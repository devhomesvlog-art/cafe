# Security Specification — Farzi Café Reservation & Admin System

## 1. Data Invariants
1. **Atomic Slot Locking**: A reservation cannot be created without atomically creating at least one `slotLocks/{lockId}` document referencing the same `reservationId`.
2. **PII Isolation**: Customer PII (`customerName`, `customerPhone`, `customerEmail`, `adminNotes`) is stored exclusively in `/reservations/{reservationId}`, where `get` and `list` are restricted to verified administrators (`isAdmin()`).
3. **Zero Enumeration on Customer Lookup**: `/reservationLookups/{lookupKey}` uses a 64-char SHA-256 hex key derived from `reservationCode + ":" + customerEmail`, forbids `list` queries (`allow list: if false`), and excludes phone/email/adminNotes.
4. **Admin RBAC**: Administrative privileges require `request.auth != null && request.auth.token.email_verified == true` and either the bootstrapped owner email (`testphysics001@gmail.com`) or a matching entry in `/adminEmails/{email}`.
5. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time` on creation/update; `createdAt` and `reservationCode` and `lookupKey` are immutable.
6. **Status Locking**: Customers cannot self-approve (`pending` -> `confirmed`) or inject `adminNotes`.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated Admin List**: `list /reservations` without auth -> `PERMISSION_DENIED`.
2. **Non-Admin Signed-In Read**: `get /reservations/{id}` as a signed-in user not in `adminEmails` -> `PERMISSION_DENIED`.
3. **Unverified Email Admin Spoof**: `list /reservations` with `email == 'testphysics001@gmail.com'` and `email_verified == false` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Create**: `create /reservations/{id}` with extra field `isVipApproved: true` -> `PERMISSION_DENIED`.
5. **Status Shortcutting**: `create /reservations/{id}` by public user with `status: 'confirmed'` when `autoConfirm == false` -> `PERMISSION_DENIED`.
6. **Admin Notes Injection**: `create /reservations/{id}` with non-empty `adminNotes` -> `PERMISSION_DENIED`.
7. **Orphaned Reservation (No Slot Lock)**: `create /reservations/{id}` without atomic `slotLocks/{lockId}` creation -> `PERMISSION_DENIED`.
8. **Double-Booking Collision**: `create /slotLocks/{lockId}` when `slotLocks/{lockId}` already exists -> `PERMISSION_DENIED`.
9. **Resource Exhaustion / ID Poisoning**: `create /reservations/{2000-char-id}` or 50KB `specialRequests` -> `PERMISSION_DENIED`.
10. **Lookup Enumeration**: `list /reservationLookups` -> `PERMISSION_DENIED`.
11. **Customer Self-Confirm**: `update /reservations/{id}` attempting to set `status: 'confirmed'` as non-admin -> `PERMISSION_DENIED`.
12. **Timestamp Tampering**: `create /reservations/{id}` with backdated `createdAt` != `request.time` -> `PERMISSION_DENIED`.
