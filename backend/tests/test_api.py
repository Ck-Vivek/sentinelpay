import asyncio
import os
import uuid

import httpx

# Must be set before importing app.main
os.environ["DATABASE_URL"] = "sqlite:///./test_sentinelpay.db"

from app.main import app


def test_full_sentinelpay_backend_flow():
    async def _run():
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
                # 1. Health check
                r = await client.get("/api/health")
                assert r.status_code == 200
                assert r.json()["status"] == "ok"

                # 2. Reset demo state & verify seed data
                r = await client.post("/api/demo/reset")
                assert r.status_code == 200

                wallet = (await client.get("/api/wallet")).json()
                assert wallet["user"]["name"] == "Arjun Kumar"
                assert wallet["user"]["upi_id"] == "arjun@oksentinel"
                assert wallet["user"]["wallet_balance"] == 24850.0
                assert wallet["multi_account_warning"]["accounts_count"] == 3
                assert wallet["multi_account_warning"]["triggered"] is True
                assert len(wallet["devices"]) == 2

                # 3. Dashboard overview KPIs
                dash = (await client.get("/api/dashboard/overview")).json()
                assert dash["kpis"]["total_volume"] == 18450.0
                assert dash["kpis"]["fraud_blocked"] == 42500.0
                assert len(dash["transactions"]) == 7

                # 4. Normal payment + Idempotency replay protection
                idem_key = f"test-idem-{uuid.uuid4().hex}"
                pay_payload = {
                    "recipient_upi": "nandini@okicici",
                    "recipient_name": "Nandini Tea Stall",
                    "category": "Food & Beverages",
                    "amount": 150.0,
                    "idempotency_key": idem_key,
                }
                r1 = (await client.post("/api/payments/initiate", json=pay_payload)).json()
                assert r1["status"] == "PAID"
                assert r1["decision"] == "APPROVE"
                assert r1["idempotent_replay"] is False
                assert r1["latency_ms"] < 100
                assert r1["wallet_balance"] == 24700.0

                # Replay with same idempotency_key must NOT debit again
                r2 = (await client.post("/api/payments/initiate", json=pay_payload)).json()
                assert r2["idempotent_replay"] is True
                assert r2["order_id"] == r1["order_id"]
                assert (await client.get("/api/wallet")).json()["user"]["wallet_balance"] == 24700.0

                # 5. Weak network simulation ("Poll, Don't Re-Pay")
                weak_key = f"weak-idem-{uuid.uuid4().hex}"
                weak_resp = (
                    await client.post(
                        "/api/payments/initiate",
                        json={
                            "recipient_upi": "bmrcl@okicici",
                            "recipient_name": "Metro Mobility",
                            "amount": 100.0,
                            "idempotency_key": weak_key,
                            "simulate_weak_network": True,
                        },
                    )
                ).json()
                assert weak_resp["status"] == "PENDING"
                assert weak_resp["weak_network_timeout"] is True

                order_id = weak_resp["order_id"]
                settled = False
                for _ in range(16):
                    st = (await client.get(f"/api/payments/{order_id}/status")).json()
                    if st["status"] == "PAID":
                        settled = True
                        assert st["wallet_balance"] == 24600.0
                        break
                    await asyncio.sleep(0.5)
                assert settled, "Weak-network order did not settle to PAID in time"

                # 6. Challenge + PIN verification
                chal_resp = (
                    await client.post(
                        "/api/payments/initiate",
                        json={
                            "recipient_upi": "croma@okaxis",
                            "recipient_name": "Croma Electronics",
                            "amount": 9500.0,
                            "idempotency_key": f"chal-{uuid.uuid4().hex}",
                            "spoof_location_delhi": True,
                        },
                    )
                ).json()
                assert chal_resp["decision"] == "CHALLENGE"
                assert chal_resp["status"] == "HELD_FOR_REVIEW"

                # Invalid PIN -> 400
                bad_pin = await client.post(
                    f"/api/payments/{chal_resp['order_id']}/verify-pin",
                    json={"pin": "0000"},
                )
                assert bad_pin.status_code == 400

                # Valid PIN -> PAID
                good_pin = await client.post(
                    f"/api/payments/{chal_resp['order_id']}/verify-pin",
                    json={"pin": "1234"},
                )
                assert good_pin.status_code == 200
                assert good_pin.json()["status"] == "PAID"
                assert good_pin.json()["wallet_balance"] == 15100.0

                # 7. High-risk Fraud Block (Impossible travel + New unrecognized device)
                fraud_resp = (
                    await client.post(
                        "/api/payments/initiate",
                        json={
                            "recipient_upi": "apex@okicici",
                            "recipient_name": "Apex Digital Store",
                            "amount": 12000.0,
                            "idempotency_key": f"fraud-{uuid.uuid4().hex}",
                            "spoof_location_delhi": True,
                            "new_unrecognized_device": True,
                        },
                    )
                ).json()
                assert fraud_resp["decision"] == "DECLINE"
                assert fraud_resp["status"] == "FAILED"
                assert fraud_resp["risk_score"] >= 0.94
                assert fraud_resp["wallet_balance"] == 15100.0

                # 8. Revoke unknown session
                rev = await client.post("/api/devices/dev-arjun-chrome-mumbai/revoke")
                assert rev.status_code == 200
                assert rev.json()["device"]["is_revoked"] is True

                # 9. Analyst review persistence
                rev_post = await client.post(
                    "/api/reviews",
                    json={
                        "payment_id": fraud_resp["payment_id"],
                        "verdict": "CONFIRM_FRAUD",
                        "reviewer_name": "Lead Analyst",
                    },
                )
                assert rev_post.status_code == 200
                assert rev_post.json()["verdict"] == "CONFIRM_FRAUD"

                # 10. 100-Timeout Concurrency Stress Test
                stress = (await client.post("/api/resilience/stress-test")).json()
                assert stress["total_requests"] == 100
                assert stress["sentinelpay_protected"]["double_charges"] == 0
                assert stress["sentinelpay_protected"]["successful_charges"] == 1
                assert stress["unprotected_baseline"]["double_charges"] > 0

                # 11. Final demo reset restores clean state
                await client.post("/api/demo/reset")
                assert (await client.get("/api/wallet")).json()["user"]["wallet_balance"] == 24850.0

    try:
        asyncio.run(_run())
    finally:
        db_file = os.path.join(os.path.dirname(os.path.dirname(__file__)), "test_sentinelpay.db")
        if os.path.exists(db_file):
            os.remove(db_file)
