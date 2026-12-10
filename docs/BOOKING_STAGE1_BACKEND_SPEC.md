# Appuge Nanny Partner — Booking Requests, Attendance & Homepage Backend Specification (Stage 1)

This document records the backend, database, matching, and notification contracts required to connect the redesigned `AppugeNannyPartner` mobile experience to a live production server. Currently `PARTNER_ENV_CONFIG.apiBaseUrl` is `null`, so the app runs against `DemoSandboxGateway` in `__DEV__` mode while `HttpPartnerGateway` defines the production HTTP client contracts.

---

## 1. New & Updated REST API Contracts (`HttpPartnerGateway`)

- `GET /api/v1/partner/workspace`
  - Returns `PartnerWorkspaceSnapshot` including `profile`, `enquiries` (matched booking requests), `managedBookings` (`UPCOMING`, `ONGOING`, `COMPLETED`, `CANCELLED`), `incidents`, `notifications`, and `payments`.
- `PATCH /api/v1/partner/availability/status`
  - Accepts the requested `isOnline` value and returns the canonical updated `PartnerProfile`; the client must not display success until the returned value matches the request.
  - Revalidates approval, active membership, service areas, care preferences, and at least one active working day before allowing `isOnline = true`. Return a clear `403`/`422` reason for ineligible or suspended accounts.
  - An offline transition must take effect before the server confirms the response. Existing confirmed bookings remain visible and actionable.
- `POST /api/v1/partner/requests/:enquiryId/accept` (with `Idempotency-Key` header)
  - Atomically revalidates nanny eligibility (approved verification, active membership, `isOnline`, service area, schedule conflict) and request availability (`status = 'NEW'`, not expired).
  - Returns `{ enquiry, booking }` or HTTP `409 Conflict` with an actionable message explaining that the request can no longer be accepted.
- `POST /api/v1/partner/requests/:enquiryId/reject`
  - Marks the request closed/declined for this nanny without automatic profile penalty.
- `POST /api/v1/partner/bookings/:bookingId/start`
  - Transitions `UPCOMING -> ONGOING` and records `checked_in_at` / `started_at`.
- `POST /api/v1/partner/bookings/:bookingId/complete`
  - Validates `ONGOING` status (and optional customer completion OTP), transitions `ONGOING -> COMPLETED`, and triggers idempotent wallet credit (`PENDING` -> `AVAILABLE` settlement).
- `POST /api/v1/partner/bookings/:bookingId/messages`
  - Appends a booking-scoped message for confirmed `UPCOMING` / `ONGOING` bookings.
- `POST /api/v1/partner/payments/payout-methods/bank` & `/upi`
- `POST /api/v1/partner/payments/withdrawals` & `/:withdrawalId/confirm`

---

## 2. Required PostgreSQL Tables (Missing Live DB)

1. `booking_requests` (`id`, `enquiry_number`, `customer_id`, `service_type`, `service_area`, `date`, `start_time`, `end_time`, `required_skills`, `preferred_language`, `proposed_earnings_paise`, `status`, `expires_at`, `assigned_nanny_id`)
2. `booking_request_dispatches` (`request_id`, `nanny_id`, `dispatch_status`, `notified_at`, `responded_at`, `reject_reason`) — prevents duplicate notifications and tracks per-nanny acceptance/rejection.
3. `bookings` (`id`, `booking_reference`, `request_id`, `nanny_id`, `customer_id`, `status`, `exact_address`, `customer_instructions`, `attendance_checked_in_at`, `attendance_started_at`, `attendance_completed_at`, `completion_otp_hash`)
4. `booking_messages` (`id`, `booking_id`, `sender_role`, `body`, `created_at`)
5. `booking_reviews` (`id`, `booking_id`, `nanny_id`, `customer_id`, `rating`, `comment`, `created_at`)
6. `payout_methods` & `withdrawal_requests` (from Stage 1/2 Payments spec).

---

## 3. Matching, Concurrency & Push Notifications (Missing Live Services)

- **Backend Matching Engine**: Must filter eligible nannies on verification approval, active subscription, `is_online = true`, service area match, care type, skills, experience, language, working hours, and zero overlapping `UPCOMING`/`ONGOING` bookings.
- **Offline Dispatch & Notifications**: Exclude offline nannies from every new-request matching/dispatch query and do not enqueue or send `NEW_BOOKING_REQUEST` push notifications to them. Keep already-confirmed bookings, attendance, and completion actions independent of availability. An already-delivered pending request may follow its existing expiry/assignment policy, but must never be auto-assigned on an offline transition; acceptance must revalidate `is_online` atomically and reject stale requests clearly.
- **Availability/Acceptance Race**: Serialize or transactionally coordinate availability changes and request acceptance. If a partner goes offline first, a pending acceptance must fail; if acceptance commits first, preserve the resulting confirmed booking while applying the offline status.
- **Atomic Acceptance**: Use `SELECT ... FOR UPDATE` or optimistic `version` check on `booking_requests` so only the first nanny acceptance succeeds and other notified nannies receive a real-time update removing the request.
- **Push Notifications (FCM / APNs)**: Required for `NEW_BOOKING_REQUEST`, `BOOKING_ASSIGNED`, `BOOKING_CANCELLED`, `UPCOMING_REMINDER`, `PAYMENT_CREDITED`, `WITHDRAWAL_UPDATED`, and `VERIFICATION_UPDATED`.
