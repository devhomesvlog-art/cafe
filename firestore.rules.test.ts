/**
 * Firestore Security Rules Verification Suite (Dirty Dozen Adversarial Payloads)
 * Run against Firebase Rules Emulator or review against security_spec.md.
 */

export interface SecurityTestCase {
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'ALLOW' | 'PERMISSION_DENIED';
}

export const dirtyDozenTests: SecurityTestCase[] = [
  {
    name: '1. Unauthenticated Admin List on /reservations',
    operation: 'list',
    path: '/reservations',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Non-Admin Signed-In Read on /reservations/{id}',
    operation: 'get',
    path: '/reservations/res_123',
    auth: { uid: 'u1', email: 'guest@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Unverified Email Admin Spoof',
    operation: 'list',
    path: '/reservations',
    auth: { uid: 'u2', email: 'testphysics001@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Shadow Field Injection on /reservations create',
    operation: 'create',
    path: '/reservations/res_shadow',
    auth: null,
    payload: { reservationCode: 'FRZ-1234', isVipApproved: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Status Shortcutting to confirmed when autoConfirm is false',
    operation: 'create',
    path: '/reservations/res_shortcut',
    auth: null,
    payload: { reservationCode: 'FRZ-1234', status: 'confirmed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Admin Notes Injection on public create',
    operation: 'create',
    path: '/reservations/res_notes',
    auth: null,
    payload: { reservationCode: 'FRZ-1234', adminNotes: 'Comp meal' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Orphaned Reservation without slotLocks atomic write',
    operation: 'create',
    path: '/reservations/res_orphan',
    auth: null,
    payload: { reservationCode: 'FRZ-1234', slotLockIds: ['missing_lock'] },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Double-Booking Collision on existing slotLock',
    operation: 'create',
    path: '/slotLocks/2026-12-20_1930_T01',
    auth: null,
    payload: { date: '2026-12-20', time: '19:30', tableId: 'T01', reservationId: 'res_2', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Resource Exhaustion / Oversized ID poisoning',
    operation: 'create',
    path: `/reservations/${'A'.repeat(500)}`,
    auth: null,
    payload: {},
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Lookup Enumeration via list /reservationLookups',
    operation: 'list',
    path: '/reservationLookups',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Customer Self-Confirm on /reservations/{id}',
    operation: 'update',
    path: '/reservations/res_123',
    auth: null,
    payload: { status: 'confirmed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Timestamp Tampering on create',
    operation: 'create',
    path: '/reservations/res_time',
    auth: null,
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
];
