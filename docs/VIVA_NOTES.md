# StakeVault viva notes

1. **Why use virtual money?** It lets users learn project evaluation and marketplace workflows without taking real deposits or promising returns.
2. **Why store money as integer paise?** Integer arithmetic avoids floating-point rounding errors in wallet balances and ledger entries.
3. **Why maintain a ledger as well as a wallet balance?** The wallet is a fast current balance; append-only entries explain how it changed and allow reconciliation.
4. **Why atomic wallet updates?** Conditional updates inside transactions prevent concurrent requests from overspending or selling more units than exist.
5. **How is a wallet reconciled?** The ledger's signed sum must equal current balance minus the wallet's initial balance.
6. **Why private file storage?** Identity proofs and faculty documents contain sensitive information and should not be served from a public static directory.
7. **How are private files authorized?** The server checks whether the request is from an admin, the file owner/project owner, or assigned faculty for the linked project.
8. **Why audit logs?** Governance decisions need an attributable before/after record for review and accountability.
9. **Why are ledger and audit rows append-only?** Corrections should be new attributable events rather than silent edits that erase history.
10. **How are roles enforced?** Server pages, actions, and route handlers re-check the authenticated role and resource ownership; the UI alone is not trusted.
11. **What does email verification protect?** It reduces unverified participation in investments, submissions, comments, and leaderboard rankings.
12. **Why include tokenVersion in sessions?** Incrementing it invalidates previously issued JWT sessions after sensitive account changes.
13. **How does the project health score work?** It combines milestone progress (35), update recency (20), backer count (15), faculty verification (15), and admin rating (15).
14. **Is the health score a financial valuation?** No. It is an explainable marketplace health indicator and is not financial advice.
15. **Why are experts approved by admins?** Mentoring profiles need moderation so users cannot grant themselves privileged expert status.
16. **What can faculty verify?** Verified faculty attest only projects explicitly assigned to them; they do not receive general admin access.
17. **Why are status values strings?** SQLite support constraints in the project schema; application-level Zod schemas validate the allowed values.
18. **Why is use-of-funds stored as text?** SQLite in this setup does not use Prisma JSON fields; the application validates the serialized structured value.
19. **Why have a 24-hour sell lock?** It reduces immediate simulated arbitrage following a buy and an admin valuation change.
20. **How is project supply protected?** Database conditional updates reserve units only when the requested amount fits within remaining supply.
21. **What does the append-only audit test check?** It scans source code for application calls that update or delete audit/ledger records.
22. **Why allow local and hosted storage implementations?** The same file API supports local development and an object-storage backend for deployment.
23. **Why use Next Image?** It provides optimized responsive image delivery and reserves layout space; remote hosts are explicitly allowlisted.
24. **Why bundle the font locally?** Builds are deterministic and do not need to fetch Google Fonts during deployment.
25. **What is the PostgreSQL migration strategy?** Select a PostgreSQL Prisma schema, generate provider-specific migrations, transfer data deliberately, preserve paise and ledger history, then reconcile before switching traffic.
