# Crew auth D1 migrations

- Existing production: apply only new migrations, in numeric order. Do not rerun historical migrations on a migrated database.
- Before deploying code that reads a new table, apply its additive migration to CREW_AUTH_DB. Destructive migrations 0091 and 0092 have their own deployment and atomic empty-table guards; follow their instructions.
- 0093 moves existing runtime-created tables into migration-managed schema. It is additive and safe to repeat; existing rows are preserved.
- Historical prefixes 0003 and 0014 each have two files. Their full filenames are the identity; do not rename them. New migrations must use a unique prefix greater than the current maximum.
- Fresh installations apply the SQL files in sorted filename order. Run 0091 and 0092 as atomic batches; append the complete 0007 trigger to the 0092 batch.
- Run `node --test tests/crew-auth-schema.test.mjs` in CI or locally to verify the fresh schema, critical runtime tables, foreign keys and migration names. Check production schema before deploying an API change; CI does not apply remote migrations.
