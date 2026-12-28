/**
 * Adversarial Security Rules Verification Spec (Dirty Dozen Test Matrix)
 * Maps each threat vector to expected PERMISSION_DENIED enforcement in firestore.rules.
 */
export interface SecurityTestCase {
  id: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  actor: 'anonymous' | 'customer' | 'unverified_admin_email' | 'other_customer';
  payload: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01-privilege-escalation',
    collection: 'users/attacker_uid',
    operation: 'create',
    actor: 'customer',
    payload: { uid: 'attacker_uid', displayName: 'Mallory', role: 'admin', loyaltyPoints: 50000 },
    expected: 'PERMISSION_DENIED',
    enforcedBy: "isValidUserAccountCreate: data.role == 'customer' && data.loyaltyPoints == 0",
  },
  {
    id: 'DD-02-shadow-field-order',
    collection: 'orders/ord_1',
    operation: 'create',
    actor: 'customer',
    payload: { orderNumber: 'DSH-1001', userId: 'attacker_uid', isFreeOrder: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidOrder: data.keys().hasOnly([...])',
  },
  {
    id: 'DD-03-spoofed-owner-order',
    collection: 'orders/ord_2',
    operation: 'create',
    actor: 'customer',
    payload: { orderNumber: 'DSH-1002', userId: 'victim_uid' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidOrder: data.userId == request.auth.uid',
  },
  {
    id: 'DD-04-timestamp-forgery',
    collection: 'products/prod_1/reviews/rev_1',
    operation: 'create',
    actor: 'customer',
    payload: { productId: 'prod_1', userId: 'attacker_uid', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time',
  },
  {
    id: 'DD-05-id-poisoning',
    collection: 'products/invalid id with spaces and $$$',
    operation: 'create',
    actor: 'customer',
    payload: { name: 'Bad ID' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(productId) && isAdmin()',
  },
  {
    id: 'DD-06-blanket-order-list',
    collection: 'orders',
    operation: 'list',
    actor: 'other_customer',
    payload: {},
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'allow list: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin())',
  },
  {
    id: 'DD-07-pii-cross-read',
    collection: 'users/victim_uid/private/profile',
    operation: 'get',
    actor: 'other_customer',
    payload: {},
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'allow get: if isOwner(userId) || isAdmin()',
  },
  {
    id: 'DD-08-unverified-admin-spoof',
    collection: 'products/prod_1',
    operation: 'create',
    actor: 'unverified_admin_email',
    payload: { name: 'Spoofed Product' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: "isAdmin(): request.auth.token.email_verified == true",
  },
  {
    id: 'DD-09-terminal-order-tampering',
    collection: 'orders/ord_delivered',
    operation: 'update',
    actor: 'customer',
    payload: { orderStatus: 'placed', totalAmount: 1 },
    expected: 'PERMISSION_DENIED',
    enforcedBy: "existing().orderStatus == 'placed' && incoming().orderStatus == 'cancelled' && affectedKeys().hasOnly(['orderStatus', 'updatedAt'])",
  },
  {
    id: 'DD-10-orphaned-review',
    collection: 'products/nonexistent_prod/reviews/rev_2',
    operation: 'create',
    actor: 'customer',
    payload: { productId: 'nonexistent_prod', userId: 'attacker_uid', rating: 5 },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'exists(/databases/$(database)/documents/products/$(productId))',
  },
  {
    id: 'DD-11-unconsented-newsletter',
    collection: 'newsletterSubscribers/sub_1',
    operation: 'create',
    actor: 'anonymous',
    payload: { email: 'user@example.com', consentAccepted: false, source: 'footer' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidNewsletter: data.consentAccepted == true',
  },
  {
    id: 'DD-12-oversized-payload',
    collection: 'products/prod_1/reviews/rev_3',
    operation: 'create',
    actor: 'customer',
    payload: { comment: 'x'.repeat(5000) },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'data.comment.size() <= 1000',
  },
];
