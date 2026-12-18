# PG Management System Security Specification (Phase 0)

## Data Invariants
1. **Admin Authority**: Only verified administrators/managers (`request.auth.token.email == 'sumathiramanan728@gmail.com'` with `email_verified == true`, or an existing document in `/admins/{request.auth.uid}`) can create, update, or delete PG properties (`/pgProperties`), rooms (`/rooms`), resident profiles (`/residents`), and monthly rent invoices (`/rentInvoices`).
2. **Public Catalog vs. PII Isolation**: `/pgProperties` and `/rooms` contain non-PII listing catalog attributes and are readable for browsing. `/bookings`, `/residents`, and `/rentInvoices` contain personal data (phones, ID numbers, emergency contacts, financial ledgers) and are strictly readable only by admins or the matching authenticated guest (`resource.data.guestUid == request.auth.uid`).
3. **Booking Integrity**: A guest creating a booking in `/bookings/{bookingId}` MUST set `guestUid == request.auth.uid`, `status == 'pending'`, valid referenced `pgId` and `roomId` that exist in Firestore, and server timestamps (`request.time`). Guests cannot approve their own bookings or inject shadow fields.
4. **Terminal State & Action Scoping**: Guests may only transition their own booking from `pending` to `cancelled` (updating only `status` and `updatedAt`). Once a booking reaches `checked_out`, `rejected`, or `cancelled`, non-admins cannot mutate it.
5. **Path & Size Hardening**: Every single-document operation (`get`, `create`, `update`, `delete`) validates `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars), strict `keys().hasAll(...)` + `keys().hasOnly(...)`, and explicit `.size()` bounds on every string and array.

## Dirty Dozen Adversarial Payloads
1. **Unverified Admin Email Spoof**: Signed-in user with `email: 'sumathiramanan728@gmail.com'` and `email_verified: false` attempts to write `/pgProperties/pg1` -> **REJECTED** (`email_verified == true` enforced).
2. **Self-Assigned Admin Escalation**: Non-admin user attempts `create` on `/admins/{ownUid}` with `role: 'admin'` -> **REJECTED** (only existing verified admin can write `/admins`).
3. **Shadow Field Injection on Booking**: Guest creates `/bookings/b1` with all valid fields plus `isApproved: true` -> **REJECTED** (`keys().hasOnly(...)`).
4. **Booking Identity Spoofing**: Guest creates `/bookings/b1` with `guestUid: 'victim_uid'` -> **REJECTED** (`incoming().guestUid == request.auth.uid`).
5. **Status Skipping on Booking Create**: Guest creates `/bookings/b1` with `status: 'approved'` -> **REJECTED** (`incoming().status == 'pending'`).
6. **Orphaned Room Reference**: Guest creates `/bookings/b1` referencing non-existent `roomId: 'fake_room'` -> **REJECTED** (`exists(/databases/$(database)/documents/rooms/$(incoming().roomId))`).
7. **Guest Self-Approval Update**: Guest updates own `/bookings/b1` setting `status: 'approved'` -> **REJECTED** (guest update only allows `pending` -> `cancelled`).
8. **Guest PII Scraping (`list` all bookings)**: Non-admin guest calls `getDocs(collection(db, 'bookings'))` without `where('guestUid', '==', uid)` -> **REJECTED** (`allow list` requires `isAdmin() || resource.data.guestUid == request.auth.uid`).
9. **Resident PII Read by Non-Owner**: Non-admin guest attempts `get` on `/residents/res1` belonging to another resident -> **REJECTED**.
10. **Rent Ledger Tampering**: Non-admin guest attempts `update` on `/rentInvoices/inv1` setting `status: 'paid'` -> **REJECTED** (only `isAdmin()` can write `/rentInvoices`).
11. **ID Poisoning**: Attacker attempts `create` on `/bookings/<2000-char-id>` or `/bookings/bad$id` -> **REJECTED** (`isValidId(bookingId)`).
12. **Client Timestamp Forgery**: Guest creates `/bookings/b1` with backdated `createdAt` instead of `request.time` -> **REJECTED** (`incoming().createdAt == request.time`).
