# Appuge Nanny Partner — Stage 1 Payments, Wallet & Commission Backend Specification

## 1. Status of Backend Repository Discovery
The existing consumer app (`APPUGE APP`) and partner repository (`AppugeNannyPartner`) currently have no deployed HTTP/WebSocket server or Razorpay/Stripe gateway configured (`PARTNER_ENV_CONFIG.apiBaseUrl = null`).  
All mobile contracts in `src/services/api/partnerGateway.ts` (`HttpPartnerGateway`) are ready to connect once the backend service is deployed, while `__DEV__` Demo Sandbox (`DemoSandboxGateway`) implements the exact integer-paise financial ledger, idempotency, and snapshot invariants locally.

---

## 2. Database Schema (PostgreSQL Reference, Integer Paise)

```sql
-- 1. Admin-controlled platform commission rules
CREATE TABLE commission_rules (
  id                  VARCHAR(64) PRIMARY KEY,
  commission_bps      INTEGER NOT NULL CHECK (commission_bps BETWEEN 0 AND 4000), -- 1000 = 10.00%
  effective_from      TIMESTAMPTZ NOT NULL,
  reason              TEXT NOT NULL,
  updated_by_admin_id VARCHAR(64) NOT NULL,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_active           BOOLEAN NOT NULL DEFAULT TRUE
);

-- 2. Immutable audit log of every Admin commission change
CREATE TABLE commission_rule_audit (
  id                  VARCHAR(64) PRIMARY KEY,
  rule_id             VARCHAR(64) NOT NULL REFERENCES commission_rules(id),
  previous_bps        INTEGER,
  new_bps             INTEGER NOT NULL,
  effective_from      TIMESTAMPTZ NOT NULL,
  reason              TEXT NOT NULL,
  changed_by_admin_id VARCHAR(64) NOT NULL,
  changed_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Historical commission snapshot frozen per completed booking
CREATE TABLE booking_commission_snapshots (
  booking_id                    VARCHAR(64) PRIMARY KEY,
  booking_reference             VARCHAR(64) NOT NULL UNIQUE,
  nanny_id                      VARCHAR(64) NOT NULL,
  eligible_booking_amount_paise BIGINT NOT NULL CHECK (eligible_booking_amount_paise >= 0),
  commission_rule_id            VARCHAR(64) NOT NULL REFERENCES commission_rules(id),
  applied_commission_bps        INTEGER NOT NULL,
  commission_amount_paise       BIGINT NOT NULL CHECK (commission_amount_paise >= 0),
  deductions_paise              BIGINT NOT NULL DEFAULT 0 CHECK (deductions_paise >= 0),
  deductions_reason             TEXT,
  net_nanny_earnings_paise      BIGINT NOT NULL CHECK (net_nanny_earnings_paise >= 0),
  calculated_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Wallet balances (derived/cached from ledger)
CREATE TABLE wallet_accounts (
  nanny_id                    VARCHAR(64) PRIMARY KEY,
  currency                    CHAR(3) NOT NULL DEFAULT 'INR',
  pending_earnings_paise      BIGINT NOT NULL DEFAULT 0,
  available_balance_paise     BIGINT NOT NULL DEFAULT 0,
  withdrawal_processing_paise BIGINT NOT NULL DEFAULT 0, -- Stage 2
  total_withdrawn_paise       BIGINT NOT NULL DEFAULT 0, -- Stage 2
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Append-only auditable ledger with idempotency protection
CREATE TABLE wallet_ledger_entries (
  id                VARCHAR(64) PRIMARY KEY,
  transaction_id    VARCHAR(64) NOT NULL UNIQUE,
  idempotency_key   VARCHAR(128) NOT NULL UNIQUE,
  nanny_id          VARCHAR(64) NOT NULL REFERENCES wallet_accounts(nanny_id),
  booking_id        VARCHAR(64) REFERENCES booking_commission_snapshots(booking_id),
  type              VARCHAR(32) NOT NULL, -- BOOKING_CREDIT | SETTLEMENT_RELEASE | ADJUSTMENT_* | WITHDRAWAL
  bucket            VARCHAR(32) NOT NULL, -- PENDING | AVAILABLE | WITHDRAWAL_PROCESSING | WITHDRAWN
  direction         VARCHAR(10) NOT NULL, -- CREDIT | DEBIT
  amount_paise      BIGINT NOT NULL CHECK (amount_paise >= 0),
  status            VARCHAR(24) NOT NULL,
  note              TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 3. REST API Endpoints Wired in `HttpPartnerGateway`

| Endpoint | Method | Purpose | Idempotency / Auth |
|---|---|---|---|
| `/api/v1/partner/payments/overview` | `GET` | Wallet balances, booking earnings, ledger history, active commission rule | Partner JWT (`PARTNER_NANNY`) |
| `/api/v1/partner/payments/booking-credits` | `POST` | Process verified booking completion & record frozen commission snapshot | `Idempotency-Key` header + unique `booking_id` |
| `/api/v1/partner/payments/settlements/:bookingId` | `POST` | Move `PENDING` booking credit to `AVAILABLE` once settlement window passes | `Idempotency-Key` header |
| `/api/v1/admin/commission-rules` | `POST` | Configure / update commission %, effective date, and audit reason | Super Admin RBAC JWT only |

---

## 4. Stage 2 Readiness
- `wallet_accounts.withdrawal_processing_paise` and `total_withdrawn_paise` are already provisioned in both schema and domain models.
- `WalletSummary.withdrawalStage2Enabled` is `false` in Stage 1; mobile UI displays a non-interactive Stage 2 notice rather than a fake withdrawal form.
- Stage 2 will add Nanny Bank/UPI beneficiary verification, payout initiation (`AVAILABLE` → `WITHDRAWAL_PROCESSING`), RazorpayX/Cashfree payout webhook reconciliation (`WITHDRAWAL_PROCESSING` → `WITHDRAWN`), and TDS/invoice generation.
