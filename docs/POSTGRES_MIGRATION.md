# PostgreSQL schema and migration plan

Prisma's `datasource.provider` must be a literal in Prisma 5; it cannot be selected with an environment variable at application runtime. `prisma/schema.prisma` remains the SQLite development schema. The PostgreSQL variant lives in `prisma/postgresql/schema.prisma`, with its own adjacent migration directory.

## Local SQLite

```text
npx prisma generate --schema prisma/schema.prisma
npx prisma migrate dev --schema prisma/schema.prisma
```

## Neon or Supabase PostgreSQL

1. Create a PostgreSQL database and configure a TLS-enabled `DATABASE_URL` as a deployment secret.
2. Compare `prisma/postgresql/schema.prisma` with `prisma/schema.prisma` before generating or applying migrations. Keep models, relations, indexes, defaults, and validation assumptions aligned.
3. Generate and review provider-specific migration SQL against a disposable PostgreSQL database:

   ```text
   npx prisma generate --schema prisma/postgresql/schema.prisma
   npx prisma migrate dev --schema prisma/postgresql/schema.prisma --name initial_postgresql
   ```

4. For deployment, apply reviewed migrations with:

   ```text
   npx prisma migrate deploy --schema prisma/postgresql/schema.prisma
   ```

5. Export SQLite records and import them with a purpose-built, idempotent migration program. Preserve IDs, relations, timestamps, role/status strings, integer paise, verification state, notification read flags, and ledger ordering. Do not convert monetary values through floating-point rupees.
6. Reconcile every wallet (`sum(ledger amountPaise) = balancePaise - initialBalancePaise`) and check row counts/foreign keys before switching writes.
7. Back up both databases, rehearse rollback, then build the production app against the PostgreSQL-generated Prisma Client.

Do not point a PostgreSQL-generated client at SQLite or reuse SQLite migration SQL on PostgreSQL. SQLite and PostgreSQL migration histories are separate. JSON-like fields remain validated text until an explicitly reviewed schema migration changes their representation.
