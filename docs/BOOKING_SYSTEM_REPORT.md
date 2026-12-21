# Booking System Report

**Date:** 19 December 2026  
**Workspace:** `D:\G K paints`

## Implemented in the application

- Public appointment request form with contact details, appointment type, preferred date/time, duration and project notes.
- Availability lookup and booking submission API integration.
- Stable request idempotency key across submission retries.
- Booking status workflow for pending, confirmed, cancelled and completed requests, plus rescheduling and event history.
- Conflict detection that serializes overlapping schedule changes using a database mutex row and transaction.
- Admin list/calendar views, booking history, contact options and role-gated management controls.
- Dashboard booking metrics are schema-gated and shown as unavailable until the verified feature schema exists.

## Verification

Fixture-based frontend utility tests cover time overlap and minimum lead-time validation. Playwright covers public booking display/submission behavior and admin fixture calendar/update behavior. These tests exercise mocked/fixture APIs; they do not prove durable persistence in MariaDB.

The new `bookings`, `booking_events`, and `booking_schedule_mutex` tables are part of Migration 010 and are absent from the active live schema. Migration 010 has not been executed because the configured isolated integration identity previously returned `ER_ACCESS_DENIED_ERROR`. No real customer appointment was created or modified. Database conflict enforcement, reschedule persistence, and booking-history durability remain pending isolated database integration tests.

## Screenshots

Fixture-backed UI screenshots (not live booking records):

- [Public booking — desktop](screenshots/admin-modules/booking-request-desktop-fixture.png)
- [Public booking — mobile](screenshots/admin-modules/booking-request-mobile-fixture.png)
- [Admin bookings — desktop](screenshots/admin-modules/admin-bookings-desktop-fixture.png)
- [Admin bookings — mobile](screenshots/admin-modules/admin-bookings-mobile-fixture.png)

## Acceptance

Application flow and fixture UI are implemented. Full booking acceptance remains blocked on an authorized isolated MariaDB account, Migration 010 rehearsal, persistence/conflict integration checks, and a fresh TiDB compatibility run. No live migration is authorized or performed.
