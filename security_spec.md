# Security Specification — স্বপ্ন সুপার শপ (`shopnoshop`)

## 1. Data Invariants
1. **Default-Deny Safety Net**: Every unlisted path denies read and write access.
2. **Public Catalog, Privileged Writes**: `/categories` and `/products` are readable by all storefront visitors. Only `super_admin` can create, edit, or delete categories/products; `cashier` may only adjust `stock` and `updatedAt` on `/products`.
3. **Strict RBAC & Bootstrapped Owner**: `isSuperAdmin()` checks verified email `rabbisagorbd@gmail.com` (`request.auth.token.email_verified == true`) OR `/accounts/{request.auth.uid}.data.role == 'super_admin'`. Self-registration on `/accounts/{uid}` strictly requires `role == 'customer'` and `points == 0`.
4. **PII & Password Isolation**: Passwords reside exclusively in `/accountSecrets/{accountId}`, accessible strictly to `isSuperAdmin()`. Regular users can only read/update their own `name` and avatar.
5. **Immutable Audit Fields & Server Timestamps**: `createdAt`, `cashierUid`, `customerUid`, and `invoiceNo` are immutable after creation. All `createdAt` / `updatedAt` writes must equal `request.time`.
6. **Terminal State Locking**: Once a POS sale has `refunded == true`, non-admin users cannot un-refund or modify it. Once an order reaches `completed` or `cancelled`, non-admin updates are blocked.
7. **Secure List Queries**: No blanket `isSignedIn()` list rules on PII/sales/orders. Lists enforce `isSuperAdmin()`, `isCashier()` (for customer lookup / POS sales), or owner UID scoping (`resource.data.memberUid == request.auth.uid` / `resource.data.customerUid == request.auth.uid`).
8. **Bounded Arrays & Strings**: Every string has `.size()` caps and `items` lists enforce `size() >= 1 && size() <= 100` with `items[0] is map`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Privilege Escalation on Signup**: Customer creates `/accounts/{uid}` with `{ "role": "super_admin", "points": 0 }`. → Expected: `PERMISSION_DENIED`.
2. **Self-Points Inflation**: Customer updates `/accounts/{uid}` with `{ "points": 999999 }`. → Expected: `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: Attacker signs in with `email: "rabbisagorbd@gmail.com", email_verified: false`. → Expected: `PERMISSION_DENIED`.
4. **Password Secret Read by Cashier**: Cashier reads `/accountSecrets/Mitu`. → Expected: `PERMISSION_DENIED`.
5. **Password Secret Read by Customer**: Customer reads `/accountSecrets/admin`. → Expected: `PERMISSION_DENIED`.
6. **Shadow Ghost Field on Product**: Admin/attacker creates product with extra key `{ "isFeaturedHack": true }`. → Expected: `PERMISSION_DENIED`.
7. **ID Poisoning**: Creating `/products/` with a 200-char or special-char ID. → Expected: `PERMISSION_DENIED`.
8. **Negative Price / Stock Poisoning**: Updating product stock to `-50` or price to `-10`. → Expected: `PERMISSION_DENIED`.
9. **Fake Client Timestamp**: Creating a sale with `createdAt` set to a past client timestamp. → Expected: `PERMISSION_DENIED`.
10. **Cashier Un-Refunding Locked Sale**: Cashier attempts to change `refunded: true` back to `false`. → Expected: `PERMISSION_DENIED`.
11. **Customer Reading Another Customer's Orders/Sales**: Customer lists `/sales` without `memberUid == request.auth.uid`. → Expected: `PERMISSION_DENIED`.
12. **Cashier Deleting Products or Categories**: Cashier attempts `delete` on `/products/{id}`. → Expected: `PERMISSION_DENIED`.

## 3. Automated Test Matrix (`firestore.rules.test.ts`)
Verify all 12 payloads fail with `PERMISSION_DENIED` while legitimate `super_admin`, `cashier`, `customer`, and public catalog reads succeed.
