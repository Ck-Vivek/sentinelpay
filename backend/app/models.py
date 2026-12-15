import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    JSON,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship

from app.database import Base


def gen_uuid() -> str:
    return str(uuid.uuid4())


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    name = Column(String(120), nullable=False)
    upi_id = Column(String(120), unique=True, nullable=False, index=True)
    phone = Column(String(32), nullable=False)
    wallet_balance = Column(Numeric(12, 2), nullable=False, default=0)
    avg_spend = Column(Numeric(12, 2), nullable=False, default=650)
    last_city = Column(String(80), nullable=False, default="Bengaluru")
    last_tx_at = Column(DateTime(timezone=True), nullable=True)

    devices = relationship("UserDevice", back_populates="user", cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="user", cascade="all, delete-orphan")


class UserDevice(Base):
    __tablename__ = "user_devices"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    device_fp = Column(String(64), nullable=False, index=True)
    device_label = Column(String(120), nullable=False)
    ip_address = Column(String(64), nullable=False)
    city = Column(String(80), nullable=False)
    is_trusted = Column(Boolean, nullable=False, default=False)
    is_revoked = Column(Boolean, nullable=False, default=False)
    last_seen_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    user = relationship("User", back_populates="devices")


class Order(Base):
    __tablename__ = "orders"

    order_id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    recipient_upi = Column(String(120), nullable=False)
    recipient_name = Column(String(120), nullable=False)
    category = Column(String(64), nullable=False, default="UPI Transfer")
    amount = Column(Numeric(12, 2), nullable=False)
    idempotency_key = Column(String(120), unique=True, nullable=False, index=True)
    status = Column(String(32), nullable=False, default="CREATED", index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    user = relationship("User", back_populates="orders")
    payments = relationship("Payment", back_populates="order", cascade="all, delete-orphan")


class Payment(Base):
    __tablename__ = "payments"

    payment_id = Column(String(36), primary_key=True, default=gen_uuid)
    order_id = Column(String(36), ForeignKey("orders.order_id", ondelete="CASCADE"), nullable=False, index=True)
    processor = Column(String(64), nullable=False, default="NPCI-UPI-SWITCH")
    risk_score = Column(Float, nullable=False, default=0.0)
    decision = Column(String(32), nullable=False, default="APPROVE")
    risk_reasons = Column(JSON().with_variant(JSONB, "postgresql"), nullable=False, default=list)
    device_fp = Column(String(64), nullable=False)
    ip_address = Column(String(64), nullable=False)
    city = Column(String(80), nullable=False)
    latency_ms = Column(Integer, nullable=False, default=0)
    status = Column(String(32), nullable=False, default="PENDING")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    order = relationship("Order", back_populates="payments")
    reviews = relationship("AnalystReview", back_populates="payment", cascade="all, delete-orphan")


class AnalystReview(Base):
    __tablename__ = "analyst_reviews"

    review_id = Column(String(36), primary_key=True, default=gen_uuid)
    payment_id = Column(String(36), ForeignKey("payments.payment_id", ondelete="CASCADE"), nullable=False, index=True)
    verdict = Column(String(32), nullable=False)  # CONFIRM_FRAUD | MARK_SAFE
    reviewer_name = Column(String(120), nullable=False, default="Risk Analyst")
    reviewed_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    payment = relationship("Payment", back_populates="reviews")


class AuthSession(Base):
    __tablename__ = "auth_sessions"

    session_id = Column(String(64), primary_key=True, default=gen_uuid)
    session_token = Column(String(128), unique=True, nullable=False, index=True)
    user_email = Column(String(160), nullable=False)
    device_id = Column(String(120), nullable=False, index=True)
    device_name = Column(String(160), nullable=False)
    user_agent = Column(String(512), nullable=False, default="")
    city = Column(String(80), nullable=False, default="Bengaluru")
    is_primary = Column(Boolean, nullable=False, default=False)
    is_unofficial = Column(Boolean, nullable=False, default=False)
    status = Column(String(32), nullable=False, default="ACTIVE", index=True)  # ACTIVE | UNRECOGNIZED | REVOKED
    flag_reason = Column(Text, nullable=False, default="")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)
    last_seen_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)
    revoked_at = Column(DateTime(timezone=True), nullable=True)
