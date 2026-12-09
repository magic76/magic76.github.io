# Crew auth D1 migrations

- Existing production: apply only new migrations, in numeric order. Do not rerun historical migrations on a migrated database.
- Before deploying code that reads a new table, apply its additive migration to CREW_AUTH_DB. Destructive migrations 0091 and 0092 have their own deployment and atomic empty-table guards; follow their instructions.
- 0093 moves existing runtime-created tables into migration-managed schema. It is additive and safe to repeat; existing rows are preserved.
- Historical prefixes 0003 and 0014 each have two files. Their full filenames are the identity; do not rename them. New migrations must use a unique prefix greater than the current maximum.
- Fresh installations apply the SQL files in sorted filename order. Run 0091 and 0092 as atomic batches; append the complete 0007 trigger to the 0092 batch.
- 0095 expands `koolo_fortune_reports.mode` to `bazi`, `tarot` and `vedic`. Apply the complete file as one atomic D1 batch before deploying the multi-mode book API; it copies all existing columns/rows, checks the row-count delta before swapping, and recreates the user index plus ready-report immutability trigger. Verify the resulting table SQL and `PRAGMA foreign_key_check`; keep `KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED` unset until the NT$10 admin acceptance is complete.
- Run `node --test tests/crew-auth-schema.test.mjs` in CI or locally to verify the fresh schema, critical runtime tables, foreign keys and migration names. Check production schema before deploying an API change; CI does not apply remote migrations.

- 0100 introduces verified account linking and a Google-session marker for linked administrators. Apply the complete migration as an atomic batch (including both triggers) after checking 0099 and the existing schema. No existing user is merged by migration. Deploy Pages with updated admin checks before accepting link requests. Verify fresh migration, production foreign keys and both provider sign-ins before public acceptance. Never rerun historical trigger 0007 after 0100.

- 0102 rebuilds only `koolo_account_link_apply` to protect paid generating books and preserve merged admin free-voice allowances. Confirm production CREW_AUTH_DB schema matches 0101, then apply 0102 as one atomic D1 batch in numeric order; do not rerun 0101. No new tables or data backfill; verify the trigger and `PRAGMA foreign_key_check` after applying.
