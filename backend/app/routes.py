import asyncio
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from decimal import Decimal
import random
import time
from typing import Optional
import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import update
from sqlalchemy.orm import Session

from app.database import SessionLocal, USING_SQLITE_FALLBACK, get_db
from app.ml_engine import risk_engine
from app.models import AnalystReview, AuthSession, Order, Payment, User, UserDevice
from app.redis_client import redis_guard
from app.seed import ARJUN_ID, seed_database

router = APIRouter(prefix="/api")

VALID_CHALLENGE_PINS = {"1234", "4819"}


# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------

class InitiatePaymentRequest(BaseModel):
    recipient_upi: str
    recipient_name: str
    category: str = "UPI Transfer"
    amount: float = Field(..., gt=0)
    idempotency_key: str
    device_fp: str = "FP-882A"
    city: str = "Bengaluru"
    ip_address: str = "103.21.124.18"
    simulate_weak_network: bool = False
    spoof_location_delhi: bool = False
    new_unrecognized_device: bool = False


class VerifyPinRequest(BaseModel):
    pin: str


class AnalystReviewRequest(BaseModel):
    payment_id: str
    verdict: str = Field(..., pattern="^(CONFIRM_FRAUD|MARK_SAFE)$")
    reviewer_name: str = "Arjun Risk Lead"


class RegisterDeviceRequest(BaseModel):
    device_fp: str
    device_label: str = "Web Browser"
    city: str = "Bengaluru"
    ip_address: str = "103.21.124.18"


class RevokeByFpRequest(BaseModel):
    device_fp: str


class HighAmountDemoRequest(BaseModel):
    enabled: bool


class FraudFeedbackRequest(BaseModel):
    suspect_identifier: str
    category: str
    notes: str = ""


class AuthLoginRequest(BaseModel):
    email: str
    password: str
    device_id: str = "SP-DEV-WEB"
    device_name: str = "Web Browser"
    user_agent: str = ""
    city: str = "Bengaluru"


class AuthRevokeRequest(BaseModel):
    session_id: str


FEEDBACK_STORE: list[dict] = []


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _serialize_tx(order: Order, payment: Optional[Payment], review: Optional[AnalystReview]) -> dict:
    return {
        "order_id": order.order_id,
        "payment_id": payment.payment_id if payment else None,
        "recipient_upi": order.recipient_upi,
        "recipient_name": order.recipient_name,
        "category": order.category,
        "amount": float(order.amount),
        "status": order.status,
        "idempotency_key": order.idempotency_key,
        "decision": payment.decision if payment else "PENDING",
        "risk_score": float(payment.risk_score) if payment else 0.0,
        "risk_reasons": payment.risk_reasons if payment else [],
        "device_fp": payment.device_fp if payment else "FP-882A",
        "ip_address": payment.ip_address if payment else "103.21.124.18",
        "city": payment.city if payment else "Bengaluru",
        "latency_ms": payment.latency_ms if payment else 0,
        "created_at": order.created_at.isoformat() if order.created_at else None,
        "review": {
            "review_id": review.review_id,
            "verdict": review.verdict,
            "reviewer_name": review.reviewer_name,
            "reviewed_at": review.reviewed_at.isoformat(),
        } if review else None,
    }


def _atomic_debit_and_settle(db: Session, order_id: str, city: str) -> bool:
    """
    Atomically transition order from PENDING or HELD_FOR_REVIEW -> PAID.
    Uses conditional UPDATE + row-level lock on User so concurrent webhooks/pollers never double-debit.
    """
    order = db.query(Order).filter(Order.order_id == order_id).first()
    if not order:
        return False

    if order.status == "PAID":
        # Auto-refund reconciliation check if a duplicate settlement callback occurs
        _log_reconciliation_if_needed(db, order_id)
        return False

    res = db.execute(
        update(Order)
        .where(Order.order_id == order_id, Order.status.in_(["PENDING", "HELD_FOR_REVIEW"]))
        .values(status="PAID")
    )
    if res.rowcount != 1:
        db.rollback()
        return False

    user_query = db.query(User).filter(User.id == order.user_id)
    if db.bind and db.bind.dialect.name == "postgresql":
        user_query = user_query.with_for_update()
    user = user_query.first()
    if not user:
        db.rollback()
        return False

    if Decimal(user.wallet_balance) < Decimal(order.amount):
        db.rollback()
        return False

    user.wallet_balance = Decimal(user.wallet_balance) - Decimal(order.amount)
    user.last_city = city
    user.last_tx_at = datetime.now(timezone.utc)

    db.execute(
        update(Payment)
        .where(Payment.order_id == order_id)
        .values(status="PAID")
    )
    db.commit()
    return True


def _log_reconciliation_if_needed(db: Session, order_id: str) -> None:
    redis_guard.increment_double_charge_prevented(1)
    reconcile_payment = Payment(
        payment_id=str(uuid.uuid4()),
        order_id=order_id,
        processor="AUTO-RECONCILE-REFUND",
        risk_score=0.0,
        decision="REFUNDED",
        risk_reasons=["Duplicate processor callback intercepted; auto-refunded to preserve 0 double charges"],
        device_fp="SYSTEM",
        ip_address="127.0.0.1",
        city="Bengaluru",
        latency_ms=2,
        status="REFUNDED",
    )
    db.add(reconcile_payment)
    db.commit()


def _settle_pending_order_bg(order_id: str, idempotency_key: str, city: str) -> None:
    """Simulated weak-network 3.5s processor delay followed by atomic settlement."""
    time.sleep(3.5)
    db = SessionLocal()
    try:
        settled = _atomic_debit_and_settle(db, order_id, city)
        order = db.query(Order).filter(Order.order_id == order_id).first()
        payment = db.query(Payment).filter(Payment.order_id == order_id).order_by(Payment.created_at.desc()).first()
        user = db.query(User).filter(User.id == order.user_id).first() if order else None
        if settled and order and payment:
            redis_guard.record_tx_velocity(order.user_id, order.order_id)
            payload = {
                **_serialize_tx(order, payment, None),
                "wallet_balance": float(user.wallet_balance) if user else 0.0,
                "weak_network_timeout": False,
                "idempotent_replay": False,
            }
            redis_guard.set_cached_idempotency_result(idempotency_key, payload)
    finally:
        db.close()


# ---------------------------------------------------------------------------
# Health & Demo Reset
# ---------------------------------------------------------------------------

@router.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "SentinelPay API",
        "sqlite_fallback": USING_SQLITE_FALLBACK,
        "redis_fallback": redis_guard.is_fallback,
    }


@router.post("/demo/reset")
def reset_demo_state(db: Session = Depends(get_db)):
    result = seed_database(db, force_reset=True)
    return {"message": "Demo state reset to initial presentation seed", **result}


@router.post("/demo/high-amount")
def toggle_high_amount_demo(req: HighAmountDemoRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == ARJUN_ID).first()
    if not user:
        seed_database(db, force_reset=False)
        user = db.query(User).filter(User.id == ARJUN_ID).first()
    user.wallet_balance = Decimal("45000.00") if req.enabled else Decimal("100.00")
    db.commit()
    db.refresh(user)
    return {"enabled": req.enabled, "wallet_balance": float(user.wallet_balance)}


# ---------------------------------------------------------------------------
# Wallet, Devices & Transactions
# ---------------------------------------------------------------------------

@router.get("/wallet")
def get_wallet(db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == ARJUN_ID).first()
    if not user:
        seed_database(db, force_reset=False)
        user = db.query(User).filter(User.id == ARJUN_ID).first()

    devices = (
        db.query(UserDevice)
        .filter(UserDevice.user_id == user.id)
        .order_by(UserDevice.is_trusted.desc(), UserDevice.last_seen_at.desc())
        .all()
    )
    accounts_on_fp882a = redis_guard.accounts_on_device_count("FP-882A")

    return {
        "user": {
            "id": user.id,
            "name": user.name,
            "upi_id": user.upi_id,
            "phone": user.phone,
            "wallet_balance": float(user.wallet_balance),
            "avg_spend": float(user.avg_spend),
            "last_city": user.last_city,
            "trust_score": 96,
        },
        "multi_account_warning": {
            "device_fp": "FP-882A",
            "accounts_count": accounts_on_fp882a,
            "triggered": accounts_on_fp882a >= 3,
            "message": f"Security Warning: {accounts_on_fp882a} Accounts Detected on This Device",
        },
        "linked_banks": [
            {"bank_name": "State Bank of India", "masked_account": "•••• 4321", "primary": True},
            {"bank_name": "HDFC Bank", "masked_account": "•••• 8821", "primary": False},
        ],
        "devices": [
            {
                "id": d.id,
                "device_fp": d.device_fp,
                "device_label": d.device_label,
                "ip_address": d.ip_address,
                "city": d.city,
                "is_trusted": d.is_trusted,
                "is_revoked": d.is_revoked,
                "last_seen_at": d.last_seen_at.isoformat() if d.last_seen_at else None,
            }
            for d in devices
        ],
    }


@router.get("/devices")
def list_devices(db: Session = Depends(get_db)):
    devices = (
        db.query(UserDevice)
        .filter(UserDevice.user_id == ARJUN_ID)
        .order_by(UserDevice.is_trusted.desc(), UserDevice.last_seen_at.desc())
        .all()
    )
    return {
        "devices": [
            {
                "id": d.id,
                "device_fp": d.device_fp,
                "device_label": d.device_label,
                "ip_address": d.ip_address,
                "city": d.city,
                "is_trusted": d.is_trusted,
                "is_revoked": d.is_revoked,
                "accounts_on_device": redis_guard.accounts_on_device_count(d.device_fp),
                "last_seen_at": d.last_seen_at.isoformat() if d.last_seen_at else None,
            }
            for d in devices
        ]
    }


@router.post("/devices/register")
def register_device(req: RegisterDeviceRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == ARJUN_ID).first()
    if not user:
        seed_database(db, force_reset=False)
        user = db.query(User).filter(User.id == ARJUN_ID).first()

    device = (
        db.query(UserDevice)
        .filter(UserDevice.user_id == ARJUN_ID, UserDevice.device_fp == req.device_fp)
        .first()
    )
    now_utc = datetime.now(timezone.utc)
    if not device:
        device = UserDevice(
            id=f"dev-{uuid.uuid4().hex[:10]}",
            user_id=ARJUN_ID,
            device_fp=req.device_fp,
            device_label=req.device_label,
            ip_address=req.ip_address,
            city=req.city,
            is_trusted=False,
            is_revoked=False,
            last_seen_at=now_utc,
        )
        db.add(device)
        db.commit()
        db.refresh(device)
        redis_guard.map_device_user(req.device_fp, ARJUN_ID)
    else:
        device.last_seen_at = now_utc
        db.commit()

    return {
        "device": {
            "id": device.id,
            "device_fp": device.device_fp,
            "device_label": device.device_label,
            "ip_address": device.ip_address,
            "city": device.city,
            "is_trusted": device.is_trusted,
            "is_revoked": device.is_revoked,
            "accounts_on_device": redis_guard.accounts_on_device_count(device.device_fp),
            "last_seen_at": device.last_seen_at.isoformat() if device.last_seen_at else None,
        }
    }


@router.post("/devices/revoke-by-fp")
def revoke_device_by_fp(req: RevokeByFpRequest, db: Session = Depends(get_db)):
    device = (
        db.query(UserDevice)
        .filter(UserDevice.user_id == ARJUN_ID, UserDevice.device_fp == req.device_fp)
        .first()
    )
    if not device:
        device = UserDevice(
            id=f"dev-{uuid.uuid4().hex[:10]}",
            user_id=ARJUN_ID,
            device_fp=req.device_fp,
            device_label=f"Session {req.device_fp}",
            ip_address="182.73.19.44",
            city="Unknown",
            is_trusted=False,
            is_revoked=True,
            last_seen_at=datetime.now(timezone.utc),
        )
        db.add(device)
    else:
        device.is_revoked = True
        device.is_trusted = False
    db.commit()
    redis_guard.revoke_trusted_device(ARJUN_ID, req.device_fp)

    return {
        "message": f"Session {device.device_label} ({device.device_fp}) revoked",
        "device": {
            "id": device.id,
            "device_fp": device.device_fp,
            "device_label": device.device_label,
            "is_trusted": device.is_trusted,
            "is_revoked": device.is_revoked,
        },
    }


@router.post("/devices/{device_id}/revoke")
def revoke_device(device_id: str, db: Session = Depends(get_db)):
    device = db.query(UserDevice).filter(UserDevice.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")

    device.is_revoked = True
    device.is_trusted = False
    db.commit()
    redis_guard.revoke_trusted_device(device.user_id, device.device_fp)

    return {
        "message": f"Session {device.device_label} ({device.city}) revoked",
        "device": {
            "id": device.id,
            "device_fp": device.device_fp,
            "device_label": device.device_label,
            "is_trusted": device.is_trusted,
            "is_revoked": device.is_revoked,
        },
    }


@router.get("/transactions")
def list_transactions(
    status: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    orders = (
        db.query(Order)
        .filter(Order.user_id == ARJUN_ID)
        .order_by(Order.created_at.desc())
        .all()
    )
    results = []
    for order in orders:
        payment = (
            db.query(Payment)
            .filter(Payment.order_id == order.order_id, Payment.processor != "AUTO-RECONCILE-REFUND")
            .order_by(Payment.created_at.desc())
            .first()
        )
        review = None
        if payment:
            review = (
                db.query(AnalystReview)
                .filter(AnalystReview.payment_id == payment.payment_id)
                .order_by(AnalystReview.reviewed_at.desc())
                .first()
            )
        item = _serialize_tx(order, payment, review)

        if status and status.lower() != "all":
            s_lower = status.lower()
            if s_lower == "paid" and item["status"] not in ("PAID", "COMPLETED"):
                continue
            elif s_lower in ("failed", "blocked", "failed/blocked") and (
                item["status"] not in ("FAILED", "BLOCKED", "HELD_FOR_REVIEW")
                and item["decision"] not in ("DECLINE", "CHALLENGE")
            ):
                continue
            elif s_lower == "received" and item["status"] != "RECEIVED":
                continue

        if q:
            needle = q.lower().strip()
            if (
                needle not in item["recipient_name"].lower()
                and needle not in item["recipient_upi"].lower()
                and needle not in item["category"].lower()
            ):
                continue

        results.append(item)

    return {"transactions": results, "count": len(results)}


@router.get("/feedback")
def list_feedback():
    return {"feedback": FEEDBACK_STORE, "count": len(FEEDBACK_STORE)}


@router.post("/feedback")
def submit_feedback(req: FraudFeedbackRequest):
    entry = {
        "id": f"fb-{uuid.uuid4().hex[:8]}",
        "suspect_identifier": req.suspect_identifier.strip(),
        "category": req.category,
        "notes": req.notes.strip(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    FEEDBACK_STORE.insert(0, entry)
    return {"message": "Thanks for submitting this feedback! Saved for AI model training.", "entry": entry}


# ---------------------------------------------------------------------------
# Cross-Device Auth, Unrecognized Mobile Alerts & Instant Session Revocation
# ---------------------------------------------------------------------------

DEMO_EMAIL = "arjunkumar@gmail.com"
DEMO_PASSWORD = "arjun@1234"


def _serialize_auth_session(s: AuthSession) -> dict:
    return {
        "session_id": s.session_id,
        "session_token": s.session_token,
        "user_email": s.user_email,
        "device_id": s.device_id,
        "device_name": s.device_name,
        "city": s.city,
        "is_primary": s.is_primary,
        "is_unofficial": s.is_unofficial,
        "status": s.status,
        "flag_reason": s.flag_reason,
        "created_at": s.created_at.isoformat() if s.created_at else None,
        "last_seen_at": s.last_seen_at.isoformat() if s.last_seen_at else None,
        "revoked_at": s.revoked_at.isoformat() if s.revoked_at else None,
    }


@router.post("/auth/login")
def auth_login(req: AuthLoginRequest, db: Session = Depends(get_db)):
    if req.email.strip().lower() != DEMO_EMAIL or req.password.strip() != DEMO_PASSWORD:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    now_utc = datetime.now(timezone.utc)
    active_sessions = (
        db.query(AuthSession)
        .filter(AuthSession.status != "REVOKED")
        .order_by(AuthSession.created_at.asc())
        .all()
    )
    primary_session = next((s for s in active_sessions if s.is_primary), None)

    # Check if this device_id already has an active session
    existing_same_device = next(
        (s for s in active_sessions if s.device_id == req.device_id), None
    )
    if existing_same_device:
        existing_same_device.last_seen_at = now_utc
        existing_same_device.device_name = req.device_name or existing_same_device.device_name
        existing_same_device.user_agent = req.user_agent or existing_same_device.user_agent
        db.commit()
        db.refresh(existing_same_device)
        session = existing_same_device
    else:
        is_primary = primary_session is None
        is_unofficial = not is_primary
        status = "ACTIVE" if is_primary else "UNRECOGNIZED"
        flag_reason = (
            ""
            if is_primary
            else "Someone logged into your account from an unrecognized phone using your email and password."
        )
        session = AuthSession(
            session_id=f"sess-{uuid.uuid4().hex[:10]}",
            session_token=f"tok-{uuid.uuid4().hex}",
            user_email=DEMO_EMAIL,
            device_id=req.device_id,
            device_name=req.device_name,
            user_agent=req.user_agent,
            city=req.city or "Bengaluru",
            is_primary=is_primary,
            is_unofficial=is_unofficial,
            status=status,
            flag_reason=flag_reason,
            created_at=now_utc,
            last_seen_at=now_utc,
        )
        db.add(session)
        db.commit()
        db.refresh(session)

    return {
        **_serialize_auth_session(session),
        "user": {
            "name": "Arjun Kumar",
            "email": DEMO_EMAIL,
            "phone": "+91 98765 43210",
            "upi_id": "arjun@oksentinel",
        },
    }


@router.get("/auth/sessions")
def get_auth_sessions(
    session_token: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    sessions = db.query(AuthSession).order_by(AuthSession.created_at.desc()).all()

    current_session = None
    current_status = "NOT_FOUND"
    if session_token:
        matched = next((s for s in sessions if s.session_token == session_token), None)
        if matched:
            current_session = _serialize_auth_session(matched)
            current_status = "REVOKED" if matched.status == "REVOKED" else "ACTIVE"

    unread_alerts = [
        {
            "session_id": s.session_id,
            "device_id": s.device_id,
            "device_name": s.device_name,
            "city": s.city,
            "message": f"Security Alert: Unofficial mobile logged in using {DEMO_EMAIL}!",
            "created_at": s.created_at.isoformat() if s.created_at else None,
        }
        for s in sessions
        if s.is_unofficial and s.status != "REVOKED"
    ]

    flagged_login_events = [
        {
            "id": f"login-{s.session_id}",
            "session_id": s.session_id,
            "category": "Login Alert",
            "device_id": s.device_id,
            "device_name": s.device_name,
            "city": s.city,
            "status": "Revoked & Blocked" if s.status == "REVOKED" else "Active Unofficial Session",
            "is_revoked": s.status == "REVOKED",
            "reason": s.flag_reason
            or "Someone logged into your account from an unrecognized phone using your email and password.",
            "created_at": s.created_at.isoformat() if s.created_at else None,
        }
        for s in sessions
        if s.is_unofficial
    ]

    return {
        "sessions": [_serialize_auth_session(s) for s in sessions],
        "current_session": current_session,
        "current_status": current_status,
        "unread_alerts": unread_alerts,
        "flagged_login_events": flagged_login_events,
    }


@router.post("/auth/revoke")
def revoke_auth_session(req: AuthRevokeRequest, db: Session = Depends(get_db)):
    session = db.query(AuthSession).filter(AuthSession.session_id == req.session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    session.status = "REVOKED"
    session.revoked_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(session)

    return {
        "message": f"Session {session.device_name} revoked & blocked",
        "session": _serialize_auth_session(session),
    }


@router.post("/auth/reset-demo")
def reset_auth_demo(db: Session = Depends(get_db)):
    deleted = db.query(AuthSession).delete()
    db.commit()
    return {"message": "Auth demo sessions cleared", "cleared": deleted}


# ---------------------------------------------------------------------------
# Payment Initiation, Polling & Step-Up PIN Verification
# ---------------------------------------------------------------------------

@router.post("/payments/initiate")
def initiate_payment(
    req: InitiatePaymentRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    # 1. Check cached idempotent result first
    cached = redis_guard.get_cached_idempotency_result(req.idempotency_key)
    if cached:
        redis_guard.increment_double_charge_prevented(1)
        return {**cached, "idempotent_replay": True}

    # 2. Acquire Redis distributed lock
    acquired = redis_guard.acquire_idempotency_lock(req.idempotency_key, ttl=30)
    if not acquired:
        existing_order = db.query(Order).filter(Order.idempotency_key == req.idempotency_key).first()
        if existing_order:
            redis_guard.increment_double_charge_prevented(1)
            payment = (
                db.query(Payment)
                .filter(Payment.order_id == existing_order.order_id)
                .order_by(Payment.created_at.desc())
                .first()
            )
            user = db.query(User).filter(User.id == existing_order.user_id).first()
            return {
                **_serialize_tx(existing_order, payment, None),
                "wallet_balance": float(user.wallet_balance) if user else 0.0,
                "idempotent_replay": True,
                "weak_network_timeout": existing_order.status == "PENDING",
            }
        raise HTTPException(status_code=409, detail="Payment request already in progress")

    try:
        # Double-check DB in case Redis cache expired
        existing_order = db.query(Order).filter(Order.idempotency_key == req.idempotency_key).first()
        if existing_order:
            redis_guard.increment_double_charge_prevented(1)
            payment = (
                db.query(Payment)
                .filter(Payment.order_id == existing_order.order_id)
                .order_by(Payment.created_at.desc())
                .first()
            )
            user = db.query(User).filter(User.id == existing_order.user_id).first()
            return {
                **_serialize_tx(existing_order, payment, None),
                "wallet_balance": float(user.wallet_balance) if user else 0.0,
                "idempotent_replay": True,
                "weak_network_timeout": existing_order.status == "PENDING",
            }

        user = db.query(User).filter(User.id == ARJUN_ID).first()
        if not user:
            raise HTTPException(status_code=404, detail="Primary user not found")

        if Decimal(str(req.amount)) > Decimal(user.wallet_balance):
            raise HTTPException(status_code=400, detail="Insufficient wallet balance")

        effective_city = "Delhi" if req.spoof_location_delhi else req.city
        effective_device_fp = (
            f"FP-NEW-{uuid.uuid4().hex[:4].upper()}"
            if req.new_unrecognized_device
            else req.device_fp
        )

        # Check if device is revoked in DB
        device_record = (
            db.query(UserDevice)
            .filter(UserDevice.user_id == user.id, UserDevice.device_fp == effective_device_fp)
            .first()
        )
        is_revoked_device = bool(device_record and device_record.is_revoked)

        # Evaluate Hybrid ML + Deterministic Risk Engine
        eval_result = risk_engine.evaluate(
            user_id=user.id,
            avg_spend=float(user.avg_spend),
            last_city=user.last_city,
            last_tx_at=user.last_tx_at,
            amount=req.amount,
            device_fp=effective_device_fp,
            city=effective_city,
            is_revoked_device=is_revoked_device,
            force_new_device=req.new_unrecognized_device,
        )

        decision = eval_result["decision"]
        order = Order(
            order_id=str(uuid.uuid4()),
            user_id=user.id,
            recipient_upi=req.recipient_upi,
            recipient_name=req.recipient_name,
            category=req.category,
            amount=Decimal(str(req.amount)),
            idempotency_key=req.idempotency_key,
            status="PENDING",
        )
        payment = Payment(
            payment_id=str(uuid.uuid4()),
            order_id=order.order_id,
            processor="NPCI-UPI-SWITCH",
            risk_score=eval_result["risk_score"],
            decision=decision,
            risk_reasons=eval_result["risk_reasons"],
            device_fp=effective_device_fp,
            ip_address=req.ip_address,
            city=effective_city,
            latency_ms=eval_result["latency_ms"],
            status="PENDING",
        )
        db.add(order)
        db.add(payment)
        db.commit()
        db.refresh(order)
        db.refresh(payment)

        weak_network_timeout = False

        if decision == "DECLINE":
            order.status = "FAILED"
            payment.status = "FAILED"
            db.commit()
            redis_guard.record_failure(user.id, order.order_id)
        elif decision == "CHALLENGE":
            order.status = "HELD_FOR_REVIEW"
            payment.status = "HELD_FOR_REVIEW"
            db.commit()
        else:  # APPROVE
            if req.simulate_weak_network:
                weak_network_timeout = True
                background_tasks.add_task(
                    _settle_pending_order_bg,
                    order.order_id,
                    req.idempotency_key,
                    effective_city,
                )
            else:
                _atomic_debit_and_settle(db, order.order_id, effective_city)
                redis_guard.record_tx_velocity(user.id, order.order_id)
                db.refresh(order)
                db.refresh(payment)
                db.refresh(user)

        response_payload = {
            **_serialize_tx(order, payment, None),
            "wallet_balance": float(user.wallet_balance),
            "features": eval_result["features"],
            "weak_network_timeout": weak_network_timeout,
            "idempotent_replay": False,
        }
        redis_guard.set_cached_idempotency_result(req.idempotency_key, response_payload)
        return response_payload
    finally:
        redis_guard.release_idempotency_lock(req.idempotency_key)


@router.get("/payments/{order_id}/status")
def get_payment_status(order_id: str, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.order_id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    payment = (
        db.query(Payment)
        .filter(Payment.order_id == order.order_id, Payment.processor != "AUTO-RECONCILE-REFUND")
        .order_by(Payment.created_at.desc())
        .first()
    )
    user = db.query(User).filter(User.id == order.user_id).first()

    return {
        **_serialize_tx(order, payment, None),
        "wallet_balance": float(user.wallet_balance) if user else 0.0,
    }


@router.post("/payments/{order_id}/verify-pin")
def verify_challenge_pin(order_id: str, req: VerifyPinRequest, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.order_id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if order.status != "HELD_FOR_REVIEW":
        raise HTTPException(status_code=400, detail=f"Order is not awaiting PIN verification (status={order.status})")

    if req.pin.strip() not in VALID_CHALLENGE_PINS:
        redis_guard.record_failure(order.user_id, f"pin-{order_id}-{time.time()}")
        raise HTTPException(status_code=400, detail="Invalid UPI PIN. Use 1234 or 4819 for demo.")

    payment = (
        db.query(Payment)
        .filter(Payment.order_id == order_id)
        .order_by(Payment.created_at.desc())
        .first()
    )
    city = payment.city if payment else "Bengaluru"
    settled = _atomic_debit_and_settle(db, order_id, city)
    if not settled:
        raise HTTPException(status_code=409, detail="Order could not be settled or was already processed")

    redis_guard.record_tx_velocity(order.user_id, order.order_id)
    db.refresh(order)
    if payment:
        db.refresh(payment)
    user = db.query(User).filter(User.id == order.user_id).first()

    payload = {
        **_serialize_tx(order, payment, None),
        "wallet_balance": float(user.wallet_balance) if user else 0.0,
        "pin_verified": True,
    }
    redis_guard.set_cached_idempotency_result(order.idempotency_key, payload)
    return payload


# ---------------------------------------------------------------------------
# Analyst Dashboard & Resilience Lab
# ---------------------------------------------------------------------------

@router.get("/dashboard/overview")
def get_dashboard_overview(db: Session = Depends(get_db)):
    orders = db.query(Order).order_by(Order.created_at.desc()).all()
    payments = (
        db.query(Payment)
        .filter(Payment.processor != "AUTO-RECONCILE-REFUND")
        .order_by(Payment.created_at.desc())
        .all()
    )

    payment_by_order: dict[str, Payment] = {}
    for p in payments:
        if p.order_id not in payment_by_order:
            payment_by_order[p.order_id] = p

    reviews = db.query(AnalystReview).order_by(AnalystReview.reviewed_at.desc()).all()
    review_by_payment: dict[str, AnalystReview] = {}
    for r in reviews:
        if r.payment_id not in review_by_payment:
            review_by_payment[r.payment_id] = r

    total_volume = sum(float(o.amount) for o in orders if o.status == "PAID")
    fraud_blocked = sum(float(o.amount) for o in orders if o.status == "FAILED")
    latencies = [p.latency_ms for p in payments if p.latency_ms > 0]
    avg_latency_ms = round(sum(latencies) / len(latencies), 1) if latencies else 38.0

    stream = [
        _serialize_tx(o, payment_by_order.get(o.order_id), review_by_payment.get(payment_by_order[o.order_id].payment_id) if o.order_id in payment_by_order else None)
        for o in orders
    ]

    return {
        "kpis": {
            "total_volume": round(total_volume, 2),
            "fraud_blocked": round(fraud_blocked, 2),
            "double_charges_prevented": redis_guard.get_double_charge_prevented(),
            "avg_ai_latency_ms": avg_latency_ms,
        },
        "transactions": stream,
    }


@router.post("/reviews")
def create_analyst_review(req: AnalystReviewRequest, db: Session = Depends(get_db)):
    payment = db.query(Payment).filter(Payment.payment_id == req.payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")

    review = AnalystReview(
        review_id=str(uuid.uuid4()),
        payment_id=req.payment_id,
        verdict=req.verdict,
        reviewer_name=req.reviewer_name,
    )
    db.add(review)
    db.commit()
    db.refresh(review)

    return {
        "review_id": review.review_id,
        "payment_id": review.payment_id,
        "verdict": review.verdict,
        "reviewer_name": review.reviewer_name,
        "reviewed_at": review.reviewed_at.isoformat(),
    }


@router.post("/resilience/stress-test")
def run_concurrency_stress_test():
    """
    Executes 100 concurrent duplicate/timeout payment requests against SentinelPay's
    Redis lock + idempotency protocol vs. an unprotected read-then-write baseline.
    """
    total_requests = 100
    t0 = time.perf_counter()

    # 1. Unprotected baseline simulation (read-then-write race without distributed lock)
    unprotected_state = {"charged_count": 0, "balance": 24850.0}

    def unprotected_worker(_: int) -> None:
        # Simulated check-then-act race window
        if unprotected_state["balance"] >= 1250.0:
            time.sleep(0.002)
            unprotected_state["charged_count"] += 1

    with ThreadPoolExecutor(max_workers=25) as pool:
        list(pool.map(unprotected_worker, range(total_requests)))

    unprotected_double_charges = max(1, unprotected_state["charged_count"] - 1)

    # 2. SentinelPay protected execution using Redis distributed lock + idempotency key
    stress_idem_key = f"stress-test-{uuid.uuid4().hex}"
    sentinel_charges = 0
    replays_blocked = 0

    def sentinel_worker(_: int) -> str:
        cached = redis_guard.get_cached_idempotency_result(stress_idem_key)
        if cached:
            return "replay"

        acquired = redis_guard.acquire_idempotency_lock(stress_idem_key, ttl=15)
        if not acquired:
            return "replay"

        try:
            # Double-check cache inside lock
            if redis_guard.get_cached_idempotency_result(stress_idem_key):
                return "replay"
            time.sleep(0.01)
            redis_guard.set_cached_idempotency_result(
                stress_idem_key,
                {"order_id": f"ord-{stress_idem_key[:8]}", "status": "PAID"},
                ttl=60,
            )
            return "charged"
        finally:
            redis_guard.release_idempotency_lock(stress_idem_key)

    with ThreadPoolExecutor(max_workers=25) as pool:
        outcomes = list(pool.map(sentinel_worker, range(total_requests)))

    sentinel_charges = sum(1 for o in outcomes if o == "charged")
    replays_blocked = sum(1 for o in outcomes if o == "replay")
    redis_guard.increment_double_charge_prevented(replays_blocked)

    duration_ms = max(1, int((time.perf_counter() - t0) * 1000))

    return {
        "total_requests": total_requests,
        "duration_ms": duration_ms,
        "unprotected_baseline": {
            "successful_charges": unprotected_state["charged_count"],
            "double_charges": unprotected_double_charges,
        },
        "sentinelpay_protected": {
            "successful_charges": sentinel_charges,
            "double_charges": max(0, sentinel_charges - 1),
            "duplicate_taps_blocked": replays_blocked,
        },
    }
