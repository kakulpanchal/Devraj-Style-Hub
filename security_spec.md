# Security Specification & Red-Team TDD — DEVRAJ STYLE HUB

## 1. Data Invariants
1. **Identity Integrity**: Every user-owned document (`addresses`, `cart`, `wishlist`, `orders`, `returns`, `abandonedCarts`, `reviews`) MUST enforce `userId == request.auth.uid` on creation and immutability of `userId` on update.
2. **RBAC Privilege Isolation**: Customers CANNOT set `role: 'admin'`, modify `loyaltyPoints`, or write to `/admins/{uid}`, `/products`, `/categories`, `/coupons`, or `/siteConfig`. Only verified bootstrapped admin (`manjupanchal605@gmail.com` with `email_verified == true`) or documents present in `/admins/{uid}` satisfy `isAdmin()`.
3. **PII Isolation**: Emails, phone numbers, and shipping addresses are stored strictly under `/users/{userId}/private/{docId}`, `/users/{userId}/addresses/{addressId}`, `/orders/{orderId}`, and `/newsletterSubscribers/{subscriberId}`, readable ONLY by the document owner or an admin (never blanket `isSignedIn()`).
4. **Temporal Integrity**: `createdAt` and `updatedAt` are validated against `request.time`, and `createdAt` is immutable on update.
5. **Terminal State Locking**: Delivered or cancelled orders cannot be modified by customers; only admins can process refunds or overrides.
6. **Consent Enforcement**: `newsletterSubscribers` requires `consentAccepted == true`; `abandonedCarts` requires `consentGiven == true`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Privilege Escalation**: `users/{uid}` create payload with `{ role: "admin", loyaltyPoints: 99999 }`. -> `PERMISSION_DENIED`
2. **Shadow Field Injection**: `orders/{id}` create payload with extra ghost field `{ isFreeOrder: true }`. -> `PERMISSION_DENIED`
3. **Spoofed User Ownership**: `orders/{id}` create payload where `userId` belongs to another victim UID. -> `PERMISSION_DENIED`
4. **Client Timestamp Forgery**: `products/{id}/reviews/{rid}` with backdated `createdAt: "2020-01-01"`. -> `PERMISSION_DENIED`
5. **ID Poisoning**: Document ID > 128 chars or containing `../` / spaces in `/products/{productId}`. -> `PERMISSION_DENIED`
6. **Blanket Order List Scraping**: `list` query on `/orders` without `where('userId', '==', uid)` by a non-admin. -> `PERMISSION_DENIED`
7. **PII Cross-Read**: `get` on `/users/{victimUid}/private/profile` by another signed-in customer. -> `PERMISSION_DENIED`
8. **Email Spoof Without Verification**: Admin-email token with `email_verified: false`. -> `PERMISSION_DENIED`
9. **Terminal Order Tampering**: Customer updating `orderStatus` from `'delivered'` back to `'placed'` or changing `totalAmount`. -> `PERMISSION_DENIED`
10. **Orphaned Review Injection**: Creating a review under `/products/non_existent_id/reviews/{rid}`. -> `PERMISSION_DENIED`
11. **Unconsented Newsletter Harvest**: Creating `/newsletterSubscribers/{id}` with `consentAccepted: false`. -> `PERMISSION_DENIED`
12. **Array/String Resource Exhaustion**: Sending a 10KB string in `review.comment` or `address.line1` or > 50 items in `order.items`. -> `PERMISSION_DENIED`
