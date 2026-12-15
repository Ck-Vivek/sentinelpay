from datetime import datetime, timedelta, timezone
from decimal import Decimal
import uuid
from sqlalchemy.orm import Session

from app.models import AnalystReview, Order, Payment, User, UserDevice
from app.redis_client import redis_guard

ARJUN_ID = "11111111-1111-4111-8111-111111111111"
PRIYA_ID = "22222222-2222-4222-8222-222222222222"
ROHAN_ID = "33333333-3333-4333-8333-333333333333"


def seed_database(db: Session, force_reset: bool = False) -> dict:
    existing_arjun = db.query(User).filter(User.id == ARJUN_ID).first()
    if existing_arjun and not force_reset:
        # Ensure Redis state is hydrated even on fresh Redis restart
        _hydrate_redis_from_db(db)
        return {"status": "already_seeded"}

    if force_reset:
        db.query(AnalystReview).delete()
        db.query(Payment).delete()
        db.query(Order).delete()
        db.query(UserDevice).delete()
        db.query(User).delete()
        db.commit()
        redis_guard.clear_all()

    now = datetime.now(timezone.utc)

    arjun = User(
        id=ARJUN_ID,
        name="Arjun Kumar",
        upi_id="arjun@oksentinel",
        phone="+91 98765 43210",
        wallet_balance=Decimal("100.00"),
        avg_spend=Decimal("150.00"),
        last_city="Bengaluru",
        last_tx_at=now - timedelta(minutes=18),
    )
    priya = User(
        id=PRIYA_ID,
        name="Priya Sharma",
        upi_id="priya@oksentinel",
        phone="+91 98765 11223",
        wallet_balance=Decimal("15200.00"),
        avg_spend=Decimal("520.00"),
        last_city="Bengaluru",
        last_tx_at=now - timedelta(hours=3),
    )
    rohan = User(
        id=ROHAN_ID,
        name="Rohan Verma",
        upi_id="rohan@oksentinel",
        phone="+91 98765 99887",
        wallet_balance=Decimal("8400.00"),
        avg_spend=Decimal("410.00"),
        last_city="Bengaluru",
        last_tx_at=now - timedelta(hours=6),
    )
    db.add_all([arjun, priya, rohan])
    db.flush()

    # Active sessions for Arjun
    trusted_device = UserDevice(
        id="dev-arjun-pixel8",
        user_id=ARJUN_ID,
        device_fp="FP-882A",
        device_label="Pixel 8 Pro (Current)",
        ip_address="103.21.124.18",
        city="Bengaluru",
        is_trusted=True,
        is_revoked=False,
        last_seen_at=now - timedelta(minutes=1),
    )
    unknown_session = UserDevice(
        id="dev-arjun-chrome-mumbai",
        user_id=ARJUN_ID,
        device_fp="FP-WEB-91C",
        device_label="Chrome Web",
        ip_address="49.36.88.204",
        city="Mumbai",
        is_trusted=False,
        is_revoked=False,
        last_seen_at=now - timedelta(minutes=2),
    )
    db.add_all([trusted_device, unknown_session])

    # Seed realistic small transactions (Paid, Received, Challenged, and AI-Blocked)
    seed_items = [
        {
            "order_id": "ord-seed-001",
            "payment_id": "pay-seed-001",
            "recipient_upi": "nandini@okicici",
            "recipient_name": "Nandini Tea Stall",
            "category": "Food & Beverages",
            "amount": Decimal("85.00"),
            "status": "PAID",
            "decision": "APPROVE",
            "risk_score": 0.08,
            "risk_reasons": ["Trusted device verified", "Normal spend pattern in Bengaluru"],
            "device_fp": "FP-882A",
            "ip_address": "103.21.124.18",
            "city": "Bengaluru",
            "latency_ms": 34,
            "created_at": now - timedelta(minutes=18),
        },
        {
            "order_id": "ord-seed-002",
            "payment_id": "pay-seed-002",
            "recipient_upi": "priya@oksentinel",
            "recipient_name": "Priya Sharma",
            "category": "P2P Received",
            "amount": Decimal("450.00"),
            "status": "RECEIVED",
            "decision": "APPROVE",
            "risk_score": 0.04,
            "risk_reasons": ["Verified P2P sender", "Trusted contact"],
            "device_fp": "FP-882A",
            "ip_address": "103.21.124.18",
            "city": "Bengaluru",
            "latency_ms": 22,
            "created_at": now - timedelta(minutes=45),
        },
        {
            "order_id": "ord-seed-003",
            "payment_id": "pay-seed-003",
            "recipient_upi": "refund-helpdesk@okaxis",
            "recipient_name": "UPI Refund Helpdesk",
            "category": "Fraud Blocked",
            "amount": Decimal("499.00"),
            "status": "FAILED",
            "decision": "DECLINE",
            "risk_score": 0.96,
            "risk_reasons": [
                "Unverified VPA handle mimicking bank support + anomalous geo-velocity",
                "Phishing keyword detected in VPA (refund-helpdesk)",
            ],
            "device_fp": "FP-UNK-77X",
            "ip_address": "182.73.19.44",
            "city": "Delhi",
            "latency_ms": 31,
            "created_at": now - timedelta(hours=1),
        },
        {
            "order_id": "ord-seed-004",
            "payment_id": "pay-seed-004",
            "recipient_upi": "bmrcl@okicici",
            "recipient_name": "Metro Mobility",
            "category": "Transit",
            "amount": Decimal("120.00"),
            "status": "PAID",
            "decision": "APPROVE",
            "risk_score": 0.05,
            "risk_reasons": ["Trusted device verified", "Routine commute merchant"],
            "device_fp": "FP-882A",
            "ip_address": "103.21.124.18",
            "city": "Bengaluru",
            "latency_ms": 29,
            "created_at": now - timedelta(hours=2),
        },
        {
            "order_id": "ord-seed-005",
            "payment_id": "pay-seed-005",
            "recipient_upi": "kyc-verify@ybl",
            "recipient_name": "KYC Verification Desk",
            "category": "Fraud Blocked",
            "amount": Decimal("350.00"),
            "status": "FAILED",
            "decision": "DECLINE",
            "risk_score": 0.92,
            "risk_reasons": [
                "Flagged for QR tampering & phishing handle pattern",
                "Multiple rapid high-risk requests from unrecognized device",
            ],
            "device_fp": "FP-WEB-91C",
            "ip_address": "49.36.88.204",
            "city": "Mumbai",
            "latency_ms": 35,
            "created_at": now - timedelta(hours=3),
        },
        {
            "order_id": "ord-seed-006",
            "payment_id": "pay-seed-006",
            "recipient_upi": "rohan@oksentinel",
            "recipient_name": "Rohan Verma",
            "category": "P2P Received",
            "amount": Decimal("200.00"),
            "status": "RECEIVED",
            "decision": "APPROVE",
            "risk_score": 0.06,
            "risk_reasons": ["Verified P2P sender", "Trusted contact"],
            "device_fp": "FP-882A",
            "ip_address": "103.21.124.18",
            "city": "Bengaluru",
            "latency_ms": 24,
            "created_at": now - timedelta(hours=4),
        },
        {
            "order_id": "ord-seed-007",
            "payment_id": "pay-seed-007",
            "recipient_upi": "swiggy@okhdfcbank",
            "recipient_name": "Swiggy Instamart",
            "category": "Groceries",
            "amount": Decimal("245.00"),
            "status": "PAID",
            "decision": "APPROVE",
            "risk_score": 0.12,
            "risk_reasons": ["Trusted device verified", "Consistent velocity"],
            "device_fp": "FP-882A",
            "ip_address": "103.21.124.18",
            "city": "Bengaluru",
            "latency_ms": 36,
            "created_at": now - timedelta(hours=5),
        },
        {
            "order_id": "ord-seed-008",
            "payment_id": "pay-seed-008",
            "recipient_upi": "croma@okaxis",
            "recipient_name": "Croma Accessories",
            "category": "Electronics",
            "amount": Decimal("490.00"),
            "status": "HELD_FOR_REVIEW",
            "decision": "CHALLENGE",
            "risk_score": 0.58,
            "risk_reasons": [
                "High-value first-time beneficiary spike",
                "Location shift detected (Bengaluru -> Delhi)",
            ],
            "device_fp": "FP-882A",
            "ip_address": "117.201.44.91",
            "city": "Delhi",
            "latency_ms": 41,
            "created_at": now - timedelta(hours=12),
        },
    ]

    for item in seed_items:
        order = Order(
            order_id=item["order_id"],
            user_id=ARJUN_ID,
            recipient_upi=item["recipient_upi"],
            recipient_name=item["recipient_name"],
            category=item["category"],
            amount=item["amount"],
            idempotency_key=f"seed-idem-{item['order_id']}",
            status=item["status"],
            created_at=item["created_at"],
        )
        payment = Payment(
            payment_id=item["payment_id"],
            order_id=item["order_id"],
            processor="NPCI-UPI-SWITCH",
            risk_score=item["risk_score"],
            decision=item["decision"],
            risk_reasons=item["risk_reasons"],
            device_fp=item["device_fp"],
            ip_address=item["ip_address"],
            city=item["city"],
            latency_ms=item["latency_ms"],
            status=item["status"],
            created_at=item["created_at"],
        )
        db.add(order)
        db.add(payment)

    db.commit()
    _hydrate_redis_from_db(db)
    return {"status": "seeded", "users": 3, "orders": len(seed_items)}


def _hydrate_redis_from_db(db: Session) -> None:
    # Trusted devices for Arjun
    devices = db.query(UserDevice).filter(UserDevice.user_id == ARJUN_ID).all()
    for dev in devices:
        if dev.is_trusted and not dev.is_revoked:
            redis_guard.register_trusted_device(ARJUN_ID, dev.device_fp)

    # Multi-account device mapping: FP-882A -> Arjun, Priya, Rohan (SCARD == 3)
    redis_guard.map_device_user("FP-882A", ARJUN_ID)
    redis_guard.map_device_user("FP-882A", PRIYA_ID)
    redis_guard.map_device_user("FP-882A", ROHAN_ID)

    # Seed baseline velocity for Arjun
    now_ts = datetime.now(timezone.utc).timestamp()
    redis_guard.record_tx_velocity(ARJUN_ID, "seed-vel-1", now_ts - 1080)
