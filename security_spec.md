# Mazer Billing Security Specification

## 1. Data Invariants

1. **Strict Tenant Isolation**: Every document lives under `/shops/{ownerId}` where `ownerId` matches `request.auth.uid`. No user may read, list, create, update, or delete another shop's settings, products, services, customers, invoices, or stock movements.
2. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` can never be changed after creation. Timestamps must match `request.time`.
4. **Validated Shape & Size Limits**: Every document enforces strict `hasAll` / `hasOnly` keys on create, `affectedKeys().hasOnly(...)` on update, numeric non-negative bounds where applicable, string `.size()` limits, and bounded list sizes (`vehicles <= 20`, `items <= 100`, `payments <= 50`).
5. **Audit Log Immutability**: `stockMovements` records are append-only; updates and deletes are forbidden.
6. **Invoice Payment Integrity**: Once an invoice reaches `paymentStatus == 'Paid'` with `balanceDue == 0`, no further financial mutations are permitted.

## 2. The "Dirty Dozen" Attack Payloads

1. **Cross-Tenant Product Read**: User B attempts `get /shops/userA/products/prod1` → DENIED (`isOwner`).
2. **Cross-Tenant List Scrape**: User B attempts `list /shops/userA/invoices` → DENIED (`isOwner`).
3. **Owner Spoofing on Create**: User A attempts `create /shops/userA/products/p1` with `ownerId: "userB"` → DENIED (`isValidProduct`).
4. **Unverified Email Write**: User with `email_verified: false` attempts `create /shops/userA/products/p1` → DENIED (`isVerified`).
5. **Shadow Ghost Field Injection**: User A creates a product containing `isAdmin: true` → DENIED (`keys().hasOnly`).
6. **Path ID Poisoning**: User A creates a document with a 200-char ID containing invalid characters (`$$$`) → DENIED (`isValidId`).
7. **Oversized String Exhaustion**: User A writes a `name` of 5000 characters on a product → DENIED (`size() <= 140`).
8. **Negative Selling Price Poisoning**: User A sets `sellingPrice: -50` on a product → DENIED (`sellingPrice >= 0`).
9. **Client-Spoofed Timestamp**: User A creates an invoice with a fabricated past `createdAt` instead of `serverTimestamp()` → DENIED (`createdAt == request.time`).
10. **Immutable Field Overwrite**: User A updates an invoice trying to modify `invoiceNumber` or `ownerId` → DENIED (`affectedKeys().hasOnly`).
11. **Paid Invoice Tampering**: User A attempts to change `amountPaid` on an invoice whose existing `paymentStatus == 'Paid'` → DENIED (terminal state lock).
12. **Stock Movement Audit Delete**: User A attempts `delete /shops/userA/stockMovements/m1` → DENIED (`allow delete: if false`).
