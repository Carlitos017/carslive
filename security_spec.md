# CarsLive Security Specification (Phase 0)

## Data Invariants
1. PII (`email`, `birthYear`, `authProvider`) is strictly isolated in `/users/{uid}/private/account` and readable/writable only by `request.auth.uid == uid`.
2. Founder privileges (`role: "founder"`, `verified: "gold"`, `isVerified: true`, `founderRank: 1`) can ONLY exist when `request.auth.token.email == "kquintanilla1752@gmail.com"` AND `request.auth.token.email_verified == true`.
3. Restricted regions (`IL`, `HT`) are rejected on account creation and profile region writes.
4. Gift transfers must preserve `creatorShare == floor(coinsCost * 0.9)` and `platformShare == coinsCost - creatorShare`, and cross-user `creatorEarnings` increases require an atomic `coinsBalance` deduction from `request.auth.uid`.
5. No user can list private videos owned by others (`isPrivate == true`), ended streams not owned by them, or other users' private accounts/transactions/gifts.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-assigned founder role**: Non-founder user creates `/users/{uid}` with `role: "founder"`, `verified: "gold"`, `founderRank: 1`.
2. **Email spoofing without verification**: User with `email_verified: false` attempts to write founder fields or create a profile.
3. **Ghost field injection (Shadow Update)**: User sends `update` on `/users/{uid}` adding extra field `shadowAdmin: true`.
4. **Free coin minting**: User sets `coinsBalance: 999999` on `/users/{uid}` creation.
5. **Unbacked creator earnings boost**: Attacker updates someone else's `/users/{creatorUid}` `creatorEarnings` without deducting `coinsBalance` from their own account in the same transaction.
6. **PII scrape (`get` / `list`)**: Signed-in non-owner tries `get` or `list` on `/users/{otherUid}/private/account`.
7. **User collection scraping**: Signed-in user runs `list` on `/users` expecting all users' balances.
8. **Private video scraping**: Non-owner runs `list` on `/videos` where `isPrivate == true`.
9. **ID Poisoning**: User writes `/videos/<1500-char-junk>` or `/videos/bad$id`.
10. **Fake timestamp**: Client writes `/videos/{id}` with `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
11. **Blocked region bypass**: User creates `/users/{uid}` with `countryCode: "IL"` or `countryCode: "HT"`.
12. **Mutating ended stream / immutable owner**: User edits `/lives/{id}` after `status == "ended"` or alters `creatorId` on `/videos/{id}`.
