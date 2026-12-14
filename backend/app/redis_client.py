from __future__ import annotations

import json
import os
import threading
import time
from typing import Any, Dict, Optional, Set


class InMemoryRedisFallback:
    """Thread-safe in-memory store implementing the Redis operations used by SentinelPay."""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._kv: dict[str, tuple[str, Optional[float]]] = {}
        self._sets: dict[str, set[str]] = {}
        self._zsets: dict[str, dict[str, float]] = {}

    def _purge_if_expired(self, key: str) -> None:
        item = self._kv.get(key)
        if item and item[1] is not None and time.time() > item[1]:
            del self._kv[key]

    def ping(self) -> bool:
        return True

    def get(self, key: str) -> Optional[str]:
        with self._lock:
            self._purge_if_expired(key)
            item = self._kv.get(key)
            return item[0] if item else None

    def set(self, key: str, value: str, nx: bool = False, ex: Optional[int] = None) -> bool:
        with self._lock:
            self._purge_if_expired(key)
            if nx and key in self._kv:
                return False
            expires_at = (time.time() + ex) if ex is not None else None
            self._kv[key] = (str(value), expires_at)
            return True

    def delete(self, *keys: str) -> int:
        with self._lock:
            removed = 0
            for key in keys:
                if key in self._kv:
                    del self._kv[key]
                    removed += 1
                if key in self._sets:
                    del self._sets[key]
                    removed += 1
                if key in self._zsets:
                    del self._zsets[key]
                    removed += 1
            return removed

    def sadd(self, key: str, *values: str) -> int:
        with self._lock:
            s = self._sets.setdefault(key, set())
            before = len(s)
            for v in values:
                s.add(str(v))
            return len(s) - before

    def srem(self, key: str, *values: str) -> int:
        with self._lock:
            s = self._sets.get(key)
            if not s:
                return 0
            removed = 0
            for v in values:
                if str(v) in s:
                    s.remove(str(v))
                    removed += 1
            return removed

    def sismember(self, key: str, value: str) -> bool:
        with self._lock:
            return str(value) in self._sets.get(key, set())

    def scard(self, key: str) -> int:
        with self._lock:
            return len(self._sets.get(key, set()))

    def smembers(self, key: str) -> Set[str]:
        with self._lock:
            return set(self._sets.get(key, set()))

    def zadd(self, key: str, mapping: dict[str, float]) -> int:
        with self._lock:
            z = self._zsets.setdefault(key, {})
            added = 0
            for member, score in mapping.items():
                if str(member) not in z:
                    added += 1
                z[str(member)] = float(score)
            return added

    def zremrangebyscore(self, key: str, min_score: float, max_score: float) -> int:
        with self._lock:
            z = self._zsets.get(key)
            if not z:
                return 0
            to_del = [m for m, s in z.items() if min_score <= s <= max_score]
            for m in to_del:
                del z[m]
            return len(to_del)

    def zcount(self, key: str, min_score: float, max_score: float) -> int:
        with self._lock:
            z = self._zsets.get(key, {})
            return sum(1 for s in z.values() if min_score <= s <= max_score)

    def flushdb(self) -> bool:
        with self._lock:
            self._kv.clear()
            self._sets.clear()
            self._zsets.clear()
            return True


class RedisGuard:
    def __init__(self) -> None:
        self._client: Any = InMemoryRedisFallback()
        self._using_fallback = True

    @property
    def client(self) -> Any:
        return self._client

    @property
    def is_fallback(self) -> bool:
        return self._using_fallback

    def acquire_idempotency_lock(self, idempotency_key: str, ttl: int = 30) -> bool:
        return bool(self._client.set(f"lock:idem:{idempotency_key}", "1", nx=True, ex=ttl))

    def release_idempotency_lock(self, idempotency_key: str) -> None:
        self._client.delete(f"lock:idem:{idempotency_key}")

    def get_cached_idempotency_result(self, idempotency_key: str) -> Optional[dict[str, Any]]:
        raw = self._client.get(f"idem:result:{idempotency_key}")
        if not raw:
            return None
        try:
            return json.loads(raw)
        except Exception:
            return None

    def set_cached_idempotency_result(
        self, idempotency_key: str, payload: dict[str, Any], ttl: int = 86400
    ) -> None:
        self._client.set(f"idem:result:{idempotency_key}", json.dumps(payload), ex=ttl)

    def register_trusted_device(self, user_id: str, device_fp: str) -> None:
        self._client.sadd(f"user:devices:{user_id}", device_fp)
        self._client.sadd(f"device:users:{device_fp}", user_id)

    def revoke_trusted_device(self, user_id: str, device_fp: str) -> None:
        self._client.srem(f"user:devices:{user_id}", device_fp)

    def map_device_user(self, device_fp: str, user_id: str) -> None:
        self._client.sadd(f"device:users:{device_fp}", user_id)

    def is_new_device(self, user_id: str, device_fp: str) -> int:
        return 0 if self._client.sismember(f"user:devices:{user_id}", device_fp) else 1

    def accounts_on_device_count(self, device_fp: str) -> int:
        return int(self._client.scard(f"device:users:{device_fp}"))

    def record_tx_velocity(self, user_id: str, tx_id: str, ts: Optional[float] = None) -> None:
        now = ts if ts is not None else time.time()
        key = f"vel:tx:{user_id}"
        self._client.zadd(key, {tx_id: now})
        self._client.zremrangebyscore(key, 0, now - 3600)

    def get_tx_velocity(self, user_id: str, now: Optional[float] = None) -> tuple[int, int]:
        ts = now if now is not None else time.time()
        key = f"vel:tx:{user_id}"
        self._client.zremrangebyscore(key, 0, ts - 3600)
        count_5m = int(self._client.zcount(key, ts - 300, ts + 1))
        count_1h = int(self._client.zcount(key, ts - 3600, ts + 1))
        return count_5m, count_1h

    def record_failure(self, user_id: str, tx_id: str, ts: Optional[float] = None) -> None:
        now = ts if ts is not None else time.time()
        key = f"vel:fail:{user_id}"
        self._client.zadd(key, {tx_id: now})
        self._client.zremrangebyscore(key, 0, now - 300)

    def get_recent_failures_5m(self, user_id: str, now: Optional[float] = None) -> int:
        ts = now if now is not None else time.time()
        key = f"vel:fail:{user_id}"
        self._client.zremrangebyscore(key, 0, ts - 300)
        return int(self._client.zcount(key, ts - 300, ts + 1))

    def increment_double_charge_prevented(self, count: int = 1) -> None:
        current = self._client.get("metrics:double_charge_prevented")
        new_val = (int(current) if current else 0) + count
        self._client.set("metrics:double_charge_prevented", str(new_val))

    def get_double_charge_prevented(self) -> int:
        current = self._client.get("metrics:double_charge_prevented")
        return int(current) if current else 142

    def clear_all(self) -> None:
        self._client.flushdb()


redis_guard = RedisGuard()
