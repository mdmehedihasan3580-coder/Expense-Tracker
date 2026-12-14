# Security Specification — HishabKhata Expense Tracker

## 1. Data Invariants
1. **Strict Ownership**: Every `UserProfile` at `/users/{userId}`, `Expense` at `/users/{userId}/expenses/{expenseId}`, `DebtRecord` at `/users/{userId}/debts/{debtId}`, `DebtSettlement` at `/users/{userId}/debtSettlements/{settlementId}`, and `BusinessPerson` at `/users/{userId}/businessPersons/{personId}` is strictly owned by `request.auth.uid == userId`. No cross-user reads, lists, writes, or deletes are permitted.
2. **Master Gate Integrity**: Transactions, debts, settlements, and business persons cannot be created or updated unless `/users/{userId}` exists; settlements also verify the parent `debts/{debtId}` document exists.
3. **Immutable Identity & Temporal Integrity**: `uid`, `id`, `ownerId`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Verified Auth & Bounded Values**: All writes require `request.auth.token.email_verified == true`. All strings, IDs, categories (including `unipin`, `diamond`, `subscription`, `mobile_data`), payment methods, roles (`customer`, `supplier`, `both`), dates (`YYYY-MM-DD`), status/paidAmount invariants (`open` iff `paidAmount == 0`, `partial` iff `0 < paidAmount < totalAmount`, `settled` iff `paidAmount == totalAmount`), and numeric amounts (`> 0` and `<= 100,000,000`) are strictly validated.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Cross-User Read**: User B attempts `get` on `/users/userA/expenses/exp1` or `/users/userA/debts/d1`.
2. **Cross-User List**: User B attempts `list` on `/users/userA/expenses`, `/users/userA/debts`, or `/users/userA/debtSettlements`.
3. **User Enumeration**: Any authenticated user attempts `list` on `/users`.
4. **Identity Spoofing on Create**: User A sets `ownerId: "userB"` inside `/users/userA/debts/d1`.
5. **Shadow Field Injection**: User A includes `"isAdmin": true` in `UserProfile`, `Expense`, `DebtRecord`, or `DebtSettlement`.
6. **Negative / Zero Amount**: User A creates an `Expense`, `DebtRecord`, or `DebtSettlement` with `amount: -500` or `totalAmount: 0`.
7. **Status-Amount Desync on Debt**: User A creates a `DebtRecord` with `paidAmount: 0` and `status: "settled"` (or `paidAmount > totalAmount`).
8. **Orphaned DebtSettlement**: User A creates a `DebtSettlement` referencing a non-existent `debtId`.
9. **Client Timestamp Forgery**: User A supplies a backdated `createdAt` not equal to `request.time`.
10. **Immutable Field Tampering on Update**: User A attempts to change `ownerId` or `createdAt` on an existing `Expense` or `DebtRecord`.
11. **Oversized String / Resource Exhaustion**: User A submits a 500-character `note` or 2KB `debtId`.
12. **Unverified Email Write**: User with `email_verified: false` attempts to create or update any document.
