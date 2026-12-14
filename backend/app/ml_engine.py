from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys
import time
from typing import Any, Optional

import joblib
import numpy as np

# Ensure backend root is importable when running train_models
BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from train_models import ISO_PATH, XGB_PATH, train_and_save_models
from app.redis_client import redis_guard

LONG_DISTANCE_CITY_PAIRS = {
    frozenset({"Bengaluru", "Delhi"}),
    frozenset({"Bengaluru", "Mumbai"}),
    frozenset({"Mumbai", "Delhi"}),
    frozenset({"Chennai", "Delhi"}),
    frozenset({"Hyderabad", "Delhi"}),
    frozenset({"Kolkata", "Bengaluru"}),
}


class RiskEngine:
    def __init__(self) -> None:
        self.xgb_model: Any = None
        self.iso_forest: Any = None
        self.load_models()

    def load_models(self) -> None:
        if not XGB_PATH.exists() or not ISO_PATH.exists():
            train_and_save_models()
        self.xgb_model = joblib.load(XGB_PATH)
        self.iso_forest = joblib.load(ISO_PATH)

    @staticmethod
    def _is_impossible_travel(
        last_city: Optional[str],
        current_city: str,
        last_tx_at: Optional[datetime],
        now: datetime,
    ) -> int:
        if not last_city or last_city.lower() == current_city.lower():
            return 0
        if last_tx_at is None:
            return 1 if frozenset({last_city, current_city}) in LONG_DISTANCE_CITY_PAIRS else 0

        if last_tx_at.tzinfo is None:
            last_tx_at = last_tx_at.replace(tzinfo=timezone.utc)
        within_two_hours = (now - last_tx_at) < timedelta(hours=2)
        is_long_distance = frozenset({last_city, current_city}) in LONG_DISTANCE_CITY_PAIRS
        return 1 if (within_two_hours and is_long_distance) else 0

    def evaluate(
        self,
        *,
        user_id: str,
        avg_spend: float,
        last_city: str,
        last_tx_at: Optional[datetime],
        amount: float,
        device_fp: str,
        city: str,
        is_revoked_device: bool = False,
        force_new_device: bool = False,
    ) -> dict[str, Any]:
        t0 = time.perf_counter()
        now = datetime.now(timezone.utc)
        ist_now = now + timedelta(hours=5, minutes=30)

        tx_count_5m, tx_count_1h = redis_guard.get_tx_velocity(user_id, now.timestamp())
        recent_failures_5m = redis_guard.get_recent_failures_5m(user_id, now.timestamp())
        is_new_device = 1 if force_new_device else redis_guard.is_new_device(user_id, device_fp)
        accounts_on_device = max(1, redis_guard.accounts_on_device_count(device_fp))
        amount_ratio = round(amount / max(avg_spend, 1.0), 2)
        is_impossible_travel = self._is_impossible_travel(last_city, city, last_tx_at, now)
        hour_of_day = ist_now.hour

        features = {
            "amount": float(amount),
            "amount_to_user_avg_ratio": float(amount_ratio),
            "tx_count_5m": int(tx_count_5m),
            "tx_count_1h": int(tx_count_1h),
            "is_new_device": int(is_new_device),
            "accounts_on_device_count": int(accounts_on_device),
            "is_impossible_travel": int(is_impossible_travel),
            "recent_failures_5m": int(recent_failures_5m),
            "hour_of_day": int(hour_of_day),
        }

        X = np.array([[
            features["amount"],
            features["amount_to_user_avg_ratio"],
            features["tx_count_5m"],
            features["tx_count_1h"],
            features["is_new_device"],
            features["accounts_on_device_count"],
            features["is_impossible_travel"],
            features["recent_failures_5m"],
            features["hour_of_day"],
        ]], dtype=float)

        p_xgb = float(self.xgb_model.predict_proba(X)[0][1])
        iso_raw = float(-self.iso_forest.score_samples(X)[0])
        s_iso = float(np.clip((iso_raw - 0.35) / 0.35, 0.0, 1.0))

        risk_score = round(0.65 * p_xgb + 0.35 * s_iso, 2)

        # Deterministic high-risk boost for demo fraud & impossible travel + new device
        if is_impossible_travel == 1 and is_new_device == 1:
            risk_score = max(risk_score, 0.94)
        elif is_impossible_travel == 1 and amount_ratio >= 10.0:
            risk_score = max(risk_score, 0.62)

        if is_revoked_device:
            risk_score = max(risk_score, 0.97)
            decision = "DECLINE"
        elif risk_score > 0.75:
            decision = "DECLINE"
        elif risk_score >= 0.45:
            decision = "CHALLENGE"
        else:
            decision = "APPROVE"

        reasons: list[str] = []
        if is_revoked_device:
            reasons.append("Session Revoked by Security Guard")
        if is_new_device == 1:
            reasons.append("Unrecognized device login")
        if is_impossible_travel == 1:
            reasons.append(f"Impossible travel ({last_city} -> {city})")
        if accounts_on_device >= 3 and decision != "APPROVE":
            reasons.append(f"Multi-account device ({accounts_on_device} accounts on {device_fp})")
        if amount_ratio >= 5.0 and decision != "APPROVE":
            reasons.append(f"Amount is {amount_ratio:.1f}x above average spend")
        if tx_count_5m >= 3 and decision != "APPROVE":
            reasons.append(f"High transaction velocity ({tx_count_5m} txns in 5m)")
        if recent_failures_5m >= 2:
            reasons.append(f"Repeated recent failures ({recent_failures_5m} in 5m)")

        if decision in ("CHALLENGE", "DECLINE"):
            reasons.append(f"AI Risk Score: {risk_score:.2f}")
        elif not reasons:
            reasons = ["Trusted device verified", f"Normal spend pattern in {city}"]

        latency_ms = max(1, int((time.perf_counter() - t0) * 1000))

        return {
            "risk_score": risk_score,
            "decision": decision,
            "risk_reasons": reasons,
            "features": features,
            "p_xgb": round(p_xgb, 3),
            "s_iso": round(s_iso, 3),
            "latency_ms": latency_ms,
        }


risk_engine = RiskEngine()
