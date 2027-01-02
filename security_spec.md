# Security Specification — স্বপ্ন সুপার শপ (Firestore)

## 1. Identity & Master Source of Truth
- **Verified Super Admin (`isAdmin()`)**:
  - `request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'rabbisagorbd@gmail.com'`
  - Never trusts unverified email strings or client claims.
- **Public Read-Only Storefront Data**:
  - `/settings/{configId}`, `/catalogChunks/{chunkId}`, `/offers/{offerId}` are publicly readable so shoppers see live products, categories, delivery zone, and offers. Writes are strictly locked to `isAdmin()`.
- **Append-Only Public Visitor Intake**:
  - `/visitorLogs/{visitorId}` allows strictly schema-validated `create` from homepage visitors (no public `read`, `update`, or `delete` — preventing PII scraping or tampering). Only `isAdmin()` can read/list/delete visitor logs.
- **Private & PII Collections (Admin-Only in Firestore)**:
  - `/accounts/{username}`, `/sales/{saleId}`, `/cashSessions/{sessionId}`, `/cashLogs/{logId}`, `/storeShifts/{shiftId}`, `/suppliers/{supplierId}`, `/admins/{uid}` are strictly restricted to `isAdmin()`.
  - Global catch-all default-deny: `match /{document=**} { allow read, write: if false; }`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: Auth token with `email: "rabbisagorbd@gmail.com"` and `email_verified: false` reading `/accounts/mitu`.
2. **Unauthorized Google User Write**: Verified user `other@gmail.com` writing to `/catalogChunks/chunk-0`.
3. **Ghost Field Shadow Update on VisitorLog**: Public `create` on `/visitorLogs/vis-1` containing extra field `isAdmin: true`.
4. **Oversized String Poisoning on VisitorLog**: Public `create` on `/visitorLogs/vis-2` with `areaName` of 500 chars (> 200).
5. **Invalid Document ID Poisoning**: Write to `/offers/bad$id!!` or 200-char ID.
6. **Public PII Scrape on Accounts**: Unauthenticated `list` on `/accounts`.
7. **Public Scrape on Visitor Logs**: Unauthenticated `list` on `/visitorLogs`.
8. **Public Tampering on Visitor Logs**: Unauthenticated `update` or `delete` on `/visitorLogs/vis-1`.
9. **Public Sale Forgery**: Unauthenticated `create` on `/sales/inv-999`.
10. **Public Product Tampering**: Unauthenticated `update` on `/catalogChunks/chunk-0`.
11. **Public Offer Hijack**: Unauthenticated `create` on `/offers/ofr-fake`.
12. **Invalid Enum on VisitorLog**: Public `create` on `/visitorLogs/vis-3` with `locationStatus: "hacked"`.
