"""Train synthetic XGBoost + Isolation Forest models for SentinelPay."""
from pathlib import Path
import joblib
import numpy as np
from sklearn.ensemble import IsolationForest
from xgboost import XGBClassifier

ARTIFACT_DIR = Path(__file__).resolve().parent / "app" / "ml_artifacts"
XGB_PATH = ARTIFACT_DIR / "xgb_model.joblib"
ISO_PATH = ARTIFACT_DIR / "iso_forest.joblib"

FEATURE_NAMES = [
    "amount",
    "amount_to_user_avg_ratio",
    "tx_count_5m",
    "tx_count_1h",
    "is_new_device",
    "accounts_on_device_count",
    "is_impossible_travel",
    "recent_failures_5m",
    "hour_of_day",
]


def generate_synthetic_dataset(n_samples: int = 6000, seed: int = 42):
    rng = np.random.default_rng(seed)

    # 85% normal transactions, 15% fraudulent/anomalous
    n_normal = int(n_samples * 0.85)
    n_fraud = n_samples - n_normal

    # Normal UPI transactions
    normal_amount = rng.lognormal(mean=6.0, sigma=0.75, size=n_normal).clip(20, 8000)
    normal_ratio = (normal_amount / 650.0).clip(0.05, 12.0)
    normal_tx_5m = rng.integers(0, 3, size=n_normal)
    normal_tx_1h = normal_tx_5m + rng.integers(0, 4, size=n_normal)
    normal_new_dev = rng.choice([0, 1], size=n_normal, p=[0.95, 0.05])
    normal_acc_dev = rng.choice([1, 2, 3], size=n_normal, p=[0.6, 0.25, 0.15])
    normal_travel = np.zeros(n_normal, dtype=int)
    normal_fail = rng.choice([0, 1], size=n_normal, p=[0.92, 0.08])
    normal_hour = rng.integers(7, 23, size=n_normal)

    X_normal = np.column_stack([
        normal_amount,
        normal_ratio,
        normal_tx_5m,
        normal_tx_1h,
        normal_new_dev,
        normal_acc_dev,
        normal_travel,
        normal_fail,
        normal_hour,
    ])
    y_normal = np.zeros(n_normal, dtype=int)

    # Fraudulent UPI transactions
    fraud_amount = rng.uniform(8500, 65000, size=n_fraud)
    fraud_ratio = (fraud_amount / 650.0).clip(10.0, 100.0)
    fraud_tx_5m = rng.integers(2, 9, size=n_fraud)
    fraud_tx_1h = fraud_tx_5m + rng.integers(2, 12, size=n_fraud)
    fraud_new_dev = rng.choice([0, 1], size=n_fraud, p=[0.15, 0.85])
    fraud_acc_dev = rng.choice([1, 2, 3, 4, 5], size=n_fraud, p=[0.1, 0.15, 0.35, 0.25, 0.15])
    fraud_travel = rng.choice([0, 1], size=n_fraud, p=[0.2, 0.8])
    fraud_fail = rng.integers(1, 5, size=n_fraud)
    fraud_hour = rng.choice(np.concatenate([np.arange(0, 6), np.arange(10, 24)]), size=n_fraud)

    X_fraud = np.column_stack([
        fraud_amount,
        fraud_ratio,
        fraud_tx_5m,
        fraud_tx_1h,
        fraud_new_dev,
        fraud_acc_dev,
        fraud_travel,
        fraud_fail,
        fraud_hour,
    ])
    y_fraud = np.ones(n_fraud, dtype=int)

    X = np.vstack([X_normal, X_fraud])
    y = np.concatenate([y_normal, y_fraud])

    perm = rng.permutation(len(X))
    return X[perm], y[perm], X_normal


def train_and_save_models() -> tuple[Path, Path]:
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    X, y, X_normal = generate_synthetic_dataset()

    xgb_model = XGBClassifier(
        n_estimators=90,
        max_depth=4,
        learning_rate=0.1,
        subsample=0.9,
        colsample_bytree=0.9,
        eval_metric="logloss",
        random_state=42,
        n_jobs=2,
    )
    xgb_model.fit(X, y)

    iso_forest = IsolationForest(
        n_estimators=80,
        contamination=0.12,
        random_state=42,
        n_jobs=2,
    )
    iso_forest.fit(X_normal)

    joblib.dump(xgb_model, XGB_PATH)
    joblib.dump(iso_forest, ISO_PATH)
    return XGB_PATH, ISO_PATH


if __name__ == "__main__":
    xgb_path, iso_path = train_and_save_models()
    print(f"Trained XGBoost -> {xgb_path}")
    print(f"Trained IsolationForest -> {iso_path}")
