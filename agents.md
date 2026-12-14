# AGENTS.md — SentinelPay Unified Engineering & UI Specification (v2.0)

## 1. Project Identity & Core Architecture
- **Product Name:** SentinelPay — AI-Powered Pre-Settlement Fraud Detection & Zero Double-Charge UPI Platform
- **Directory Layout:**
  - `sentinelpay/AGENTS.md` (Single source of truth)
  - `sentinelpay/docker-compose.yml` (PostgreSQL 15 + Redis 7)
  - `sentinelpay/backend/` (Python 3.11+, FastAPI, SQLAlchemy, Redis, XGBoost, Scikit-Learn Isolation Forest, Joblib)
  - `sentinelpay/frontend/` (Next.js 14 App Router, TypeScript, Tailwind CSS, Lucide Icons)
- **Target Deadline:** Working end-to-end prototype by 12:00 PM IST. Prioritize clean, runnable, bug-free code with realistic demo seed data and zero placeholder stubs.

---

## 2. Core Engineering & Resilience Rules (Non-Negotiable)
1. **Idempotency & "Poll, Don't Re-Pay" Protocol:**
   - Client generates a unique UUID `idempotency_key` per order before dispatch.
   - FastAPI acquires a distributed Redis lock (`SET lock:idem:{idempotency_key} 1 NX EX 30`). Duplicate taps or network retries return cached result (`idem:result:{key}`, TTL 24h) or current order state without creating a second payment row.
   - When `simulate_weak_network=True`, the payment enters `PENDING` state with a simulated processor delay (~3.5s) while returning an immediate timeout/pending signal to the UI. The frontend disables the Pay button (`Pay ₹1,250 (Locked)`) and polls `GET /api/payments/{order_id}/status` with backoff until `PAID` or `FAILED`.
2. **Atomic Order State Machine & 3-Way Race Protection:**
   - Strict order lifecycle: `CREATED -> PENDING -> PAID | HELD_FOR_REVIEW | FAILED`.
   - Use PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) or conditional atomic updates (`UPDATE orders SET status = :new WHERE order_id = :id AND status = 'PENDING'`) so concurrent webhook, poller, and double-tap requests never cause duplicate state transitions.
   - Include an auto-refund reconciliation check: if two successful processor callbacks ever map to one order, automatically log a reconciliation refund incident so net double charges remain `0`.
3. **Sub-100ms Hybrid ML + Deterministic Risk Engine:**
   - Extract 9 real-time features:
     1. `amount` (INR)
     2. `amount_to_user_avg_ratio` (current amount / user rolling `avg_spend`)
     3. `tx_count_5m` (Redis ZSET sliding window)
     4. `tx_count_1h` (Redis ZSET sliding window)
     5. `is_new_device` (`0` or `1` via `SISMEMBER user:devices:{user_id} {device_fp}`)
     6. `accounts_on_device_count` (`SCARD device:users:{device_fp}`)
     7. `is_impossible_travel` (`0` or `1` if city changes across long distance like Bengaluru -> Delhi within < 2 hours)
     8. `recent_failures_5m` (Redis counter)
     9. `hour_of_day` (`0–23`)
   - Compute `risk_score = round(0.65 * P_xgb + 0.35 * S_iso, 2)` (with deterministic boost if `is_impossible_travel == 1` and `is_new_device == 1` so demo fraud scenario cleanly scores `~0.94`).
   - Routing Thresholds:
     - `< 0.45` -> `APPROVE` (debit wallet, mark `PAID`)
     - `0.45 – 0.75` -> `CHALLENGE` (hold in `HELD_FOR_REVIEW`, require 4-digit PIN `1234` or `4819` via `/api/payments/{order_id}/verify-pin`)
     - `> 0.75` or revoked/blocklisted device -> `DECLINE` (block before debit, mark `FAILED`, return plain human reasons)

---

## 3. Database & Redis Schema Blueprint
### PostgreSQL Tables (`backend/app/models.py`)
- `users`: `id` (UUID PK), `name`, `upi_id` (UNIQUE), `phone`, `wallet_balance` (NUMERIC), `avg_spend` (NUMERIC), `last_city`, `last_tx_at` (TIMESTAMP)
- `user_devices`: `id` (UUID PK), `user_id` (FK), `device_fp`, `device_label`, `ip_address`, `city`, `is_trusted` (BOOLEAN), `is_revoked` (BOOLEAN), `last_seen_at`
- `orders`: `order_id` (UUID PK), `user_id` (FK), `recipient_upi`, `recipient_name`, `category`, `amount` (NUMERIC), `idempotency_key` (VARCHAR UNIQUE), `status` (VARCHAR), `created_at`
- `payments`: `payment_id` (UUID PK), `order_id` (FK), `processor`, `risk_score` (FLOAT), `decision` (VARCHAR), `risk_reasons` (JSONB), `device_fp`, `ip_address`, `city`, `latency_ms` (INT), `status` (VARCHAR), `created_at`
- `analyst_reviews`: `review_id` (UUID PK), `payment_id` (FK), `verdict` (VARCHAR: `CONFIRM_FRAUD` | `MARK_SAFE`), `reviewer_name`, `reviewed_at`

### Redis Key Patterns (`backend/app/redis_client.py`)
- `lock:idem:{idempotency_key}` -> String (`1`, TTL 30s)
- `idem:result:{idempotency_key}` -> JSON (TTL 24h)
- `device:users:{device_fp}` -> Set of `user_id`s (triggers warning when `SCARD >= 3`)
- `user:devices:{user_id}` -> Set of trusted `device_fp`s
- `vel:tx:{user_id}` -> Sorted Set of timestamps (`ZADD`) for exact 5m and 1h counts

---

## 4. Seed Data & Demo Reset Specification
On startup (and via `POST /api/demo/reset`), seed deterministic presentation state:
- **Primary User:** Arjun Kumar (`arjun@oksentinel`, `+91 98765 43210`, wallet balance `24850.00`, `avg_spend` `650.00`, `last_city` `"Bengaluru"`).
- **Multi-Account Device Seed:** Fingerprint `FP-882A` (`Pixel 8 Pro (Current)`) mapped in Redis `device:users:FP-882A` to 3 user IDs (Arjun, Priya, Rohan) so the Home Screen warning banner (`Security Warning: 3 Accounts Detected on This Device`) appears immediately.
- **Active Sessions for Arjun:**
  1. `Pixel 8 Pro (Current)` • `Bengaluru, #FP-882A` • `Trusted`
  2. `Chrome Web` • `Mumbai, 2 mins ago` • `Unrecognized` (with working `Revoke` button)
- **Linked Banks:** State Bank of India (`•••• 4321`), HDFC Bank (`•••• 8821`).
- **Seed Transactions (Volume ₹18,450+):**
  - `Nandini Tea Stall` (`nandini@okicici`, Bengaluru, `₹120.00`, `Approved`, risk `0.08`)
  - `Croma Electronics` (`croma@okaxis`, Delhi, `₹14,900.00`, `Challenged`, risk `0.62`)
  - `Apex Digital Store` (`apex@okicici`, Delhi, `₹42,500.00`, `Blocked`, risk `0.94`, reasons: `["Unrecognized device login", "Impossible travel (Bengaluru -> Delhi)", "AI Risk Score: 0.94"]`)
  - `Metro Mobility` (`bmrcl@okicici`, Bengaluru, `₹285.00`, `Approved`, risk `0.05`)
  - Plus background settled volume totaling `₹18,450` and blocked fraud totaling `₹42,500` (or `₹12,500` configurable).

---

## 5. Visual Design System & Exact UI Routes
- **Color Tokens:**
  - Deep Obsidian Navy: `#0F172A` (Wallet card, primary action buttons, Analyst sidebar)
  - Electric Emerald: `#10B981` on `#ECFDF5` (Verified badges, QR brackets, central Scan QR CTA)
  - Crisp Alabaster: `#F8FAFC` (App canvas background)
  - Pure White Cards: `#FFFFFF` with `1px solid #E2E8F0` and `24px` (`rounded-3xl`) radius
  - Warm Amber: `#D97706` on `#FFFBEB` (Multi-account banner, Weak-Network polling bar, Step-Up PIN)
  - Crisp Crimson: `#EF4444` on `#FEF2F2` (Blocked pre-settlement overlay, Revoke button)
- **Route 1: `/app` (Mobile Consumer UPI PWA — centered mobile shell on desktop `max-w-[430px]` with clean outer frame)**
  - Fixed 5-item bottom nav: `Home`, `History`, elevated emerald `Scan QR`, `Guard`, `Profile`.
  - **Home View:** SentinelPay header + bell + avatar + `Bengaluru, IN` pill; Amber Multi-Account warning banner (`Review` jumps to Guard); Obsidian Navy Wallet card with masked balance (`₹ ••••` + Eye/Eye-Off `Reveal` toggle showing `₹24,850.00`), `arjun@oksentinel`, `UPI Active`, `96% Trust Score`; 4 Quick Actions (`Scan QR`, `Pay Contact`, `To Bank`, `Self Transfer`); 8 Bill icons; 4 Travel icons.
  - **QR Scanner & Contact Search:** Camera viewfinder with emerald corner brackets + 1-tap `"Demo Merchant QR: Nandini Tea Stall"` preset; searchable contact directory.
  - **Instant UPI Transfer Sheet:** Recipient (`Nandini Tea Stall` / `nandini@okicici`), large centered `₹ 1,250` input, payment note, green Live Telemetry pill (`Device Verified • Bengaluru • IP Safe`), collapsible **Demo Simulator Controls** card with 3 toggles (`Simulate Weak Network`, `Spoof Location: Delhi`, `New Unrecognized Device`), and dynamic CTA (`Pay ₹1,250 Securely`).
  - **3 Recovery & AI Overlays:**
    1. *Timeout Recovery:* Disabled button `Pay ₹1,250 (Locked)` + amber shimmer bar `"Weak Network — Verifying your payment... Please do not pay again"` while polling backend.
    2. *Step-Up Verification:* 4-digit PIN boxes (`Verify & Pay ₹14,900`).
    3. *Payment Blocked Before Debit:* Crimson card listing bulleted human reasons + `"Dismiss & Review Devices"` button.
  - **Transaction History & Profile/Guard Views:** Search + filter pills (`All`, `Paid`, `Received`, `Failed/Blocked`); Profile with SBI/HDFC cards, Multi-Account Check, Trusted Device, and Unknown Session (`Chrome Web • Mumbai`) with live `Revoke` API call; Skeleton shimmer loaders during fetches.
- **Route 2: `/dashboard` (Desktop Analyst Command Center)**
  - Left Obsidian Navy sidebar (`Dashboard`, `Live Monitor`, `Resilience Lab`, `Reset Demo State`).
  - Top 4 KPI Cards (`Total Volume`, `Fraud Blocked`, `Double Charges Prevented`, `Avg AI Latency ~38ms`).
  - Live Pre-Settlement Transaction Stream table with risk score badges, city routes, and click-to-open **Explainable Case Review Drawer** (`Confirm Fraud` / `Mark Safe` persisted to PostgreSQL).
  - **Resilience Lab Widget:** Interactive `"Run 100-Timeout Concurrency Stress Test"` button firing 100 concurrent duplicate/timeout requests and rendering live side-by-side results (`Unprotected Baseline Double Charges: ~32` vs `SentinelPay Double Charges: 0`).