# Testing booking and workspace

The testing routes are `/testing-booking` and `/testing-admin`. They can use the existing Supabase project and Resend configuration. The production routes remain separate.

## Connect the existing project

The public Supabase URL and key are already in the project’s `.env`. These keys cannot apply migrations or administer accounts.

1. Provide a scoped Supabase personal access token with database write access and API key secret read access for this project. Store it as `SUPABASE_ACCESS_TOKEN` in the ignored `.env.local` file, then tell Codex it is ready. Never paste the token into chat. The token can be revoked after setup. [Create a token](https://supabase.com/dashboard/account/tokens).
2. The migration `supabase/migrations/20261217175922_testing_workspace.sql` adds a restricted workspace table, functions, and inactive catalog entries for the redesign. Existing active catalog entries are preserved. Connected testing bookings write real records to the shared booking tables.
3. Configure server-only `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `RESEND_FROM`, and `ADMIN_EMAIL` in the Vercel preview environment. The current website already expects these names. Enable `VITE_TESTING_BACKEND=supabase` and `TESTING_WORKSPACE_ENABLED=true` in that environment after applying the migration. Keep secret keys out of variables beginning with `VITE_`.
4. Use Supabase Auth accounts with trusted app metadata. The admin needs `{"workspace_role":"admin"}` and Haris needs `{"workspace_role":"employee","employee_name":"Haris"}`. Sign in with email and password. Identify the existing accounts before assigning roles. Do not put roles in user-editable metadata.

The Vite development server also serves the testing API when the server variables and enablement flags are configured. Vercel previews use the serverless functions. Without the enablement flags, the testing workspace remains a session-only demo.

## Verify

- Submit a testing booking, inspect it in the admin workspace, assign Haris, and verify his read-only schedule.
- Complete a booking, record its tip, and inspect the archive and CSV.
- Edit client vehicle notes and catalog prices. The testing catalog changes independently of the active production catalog.
- Clock in and out, submit a correction, and approve or reject it as admin.
- Check Resend delivery. A saved booking remains saved if email delivery fails. There is no durable email retry queue.
- Test overlapping requests. Testing writes use a database lock. Legacy writers do not yet share that lock. Coordinate them before a production cutover.

Run `npm run test:workspace`, `npx tsc --noEmit -p tsconfig.app.json`, and `npm run build` for local checks. Review existing RLS policies and configure rate limiting on the public booking endpoint before exposing it.

## Admin-only production deployment

The live `/testing-admin` route was deployed directly to Vercel from the
production baseline plus the admin workspace. The public redesign and testing
booking route were excluded. The deployment was not pushed to `main`.

To prepare a fresh isolated directory from `origin/main` and the current admin
source, run `node scripts/prepare-admin-production.mjs`. Review the generated
directory before linking or deploying it. The script does not deploy anything.
Vercel needs the existing Supabase and Resend environment variables. Admin
changes write to the shared live database. A subsequent deployment from
`main` alone will replace this direct deployment and omit the admin route.
