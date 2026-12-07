# Active Life Centre Coxhoe Strength Leaderboard

The local Next.js app includes Supabase email/password authentication, private member profiles, six-exercise lift history, personal bests, public rankings, admin moderation and member privacy requests. The provisional wordmark and colour tokens live in `app/layout.tsx` and `app/globals.css`. Place centre-approved assets in `public/branding/` when available.

## Local setup

Use Node.js 24 LTS or later, npm and a running Docker-compatible runtime. Run these commands from the project root.

```sh
npm ci
npx supabase start
cp .env.example .env.local
npm run dev
```

Copy the local publishable key printed by `npx supabase status` into `.env.local` and restart Next.js if it is running. Use `http://localhost:3000` consistently for the browser and `APP_ORIGIN`; the default local API is `http://127.0.0.1:55421`. The email redirect allowlist is in `supabase/config.toml`. Open the signup and recovery links from the local inbox (port 55424) in the same browser that requested them so Supabase can verify the PKCE exchange. Sample leaderboard entries use reserved example addresses and have no login passwords. Register a separate synthetic test account at `http://localhost:3000/register` using an address such as `your-alias@example.com` and a password of at least 12 characters. After confirming your email, finish member setup and choose whether to make your rankings public.

Run `npx supabase migration up` to apply pending migrations to the local stack while keeping test accounts and data. For a fresh start, `npx supabase db reset` rebuilds the **local** database and reloads the fixtures from `supabase/seed.sql`. A reset clears local test accounts and data. Generate the SDK types from the migrated local database with:

```sh
npx supabase gen types --schema public > /tmp/coxhoe-database.types.ts &&
  mv /tmp/coxhoe-database.types.ts lib/supabase/database.types.ts
```

To bootstrap a local admin, register and confirm a synthetic account, then use a trusted database console in local Supabase Studio (port 55423). Substitute that test account's UUID and run:

```sql
insert into public.user_roles (user_id, role)
values ('<confirmed synthetic account UUID>', 'admin')
on conflict (user_id) do update set role = excluded.role;
```

The browser role has no permissions on the role table. Keep privileged credentials outside the app. Local defaults include draft consent wording, adult bands, a self-reported competition with an optional verified-only query, example exercise-specific load ceilings and review thresholds, 20–500 kg for bodyweight and 30 submissions per hour per member. Review these with the centre before launch.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run test:db
npm run build
npx playwright install chromium
npm run test:e2e
```

The database tests apply the actual migrations and seed to an embedded PostgreSQL engine (PGlite) using a minimal local Auth schema. They check SQL rankings, consent, row permissions, snapshots and moderation independently of Docker. Chromium tests cover 320, 375, 430 and 1280 px layouts, keyboard access to the skip link and ranking table, anonymous route protection, and representative axe checks against WCAG 2.2 A/AA rules. With the local stack running and `.env.local` configured, `COXHOE_TEST_AUTH=1 npm run test:e2e` adds seeded public ranking and filter checks, registration and recovery, onboarding, profile edits, a zero-weight pull-up, correction, withdrawal, stable rankings after a profile weight edit, opt-out, admin approval, audit history, data export and the account deletion workflow. It also scans representative signed-in pages for accessibility issues. The browser test uses the local project’s Docker database container to grant and revoke a temporary synthetic moderator role and complete deletion of the synthetic member account. Use `COXHOE_REUSE_DEV_SERVER=1` only when this project’s dev server is already running on port 3000.

## Ranking and correction behaviour

An overall result requires six eligible lifts. Absolute and Pound for Pound personal bests may use different attempts. The relative total sums six percentages using the bodyweight saved with each selected attempt. Updating profile bodyweight affects future lift defaults. A correction creates a replacement, retains the original attempt’s demographic snapshots, defaults to its recorded bodyweight and keeps the original visible in private history as superseded. Withdrawal also retains the record in private history. The public Bodyweight column shows the current profile value only with separate opt-in and remains independent of attempt snapshots.

## Moderation and privacy requests

An authorised admin can review submitted, approved and rejected lifts at `/admin`. Approvals and rejections record the decision, reason and time. The review queue gives moderators the alias, lift, load and date. Exercise ceilings and review thresholds are set in the database exercise catalogue and maintained by a trusted operator.

Members can download a private JSON export from **Profile → Your data** and confirm an account deletion request. The request appears in the admin queue. The export is self-service; the centre handles requests for any additional records or corrections through its approved privacy contact once that contact is established.

A trusted operator should review the request, verify the account holder and confirm any applicable retention obligation before completing it. To inspect a synthetic request in local Studio or a trusted SQL console, bind the displayed request UUID in this query and verify the account privately:

```sql
select r.requested_at, u.id, u.email
from public.account_deletion_requests r
join auth.users u on u.id = r.user_id
where r.id = '<request UUID>';
```

Once authorised to fulfil the request, run `select private.complete_account_deletion('<request UUID>');` in the same trusted environment. The transaction deletes the Auth account and cascades through the live profile, attempts, associated moderation records, roles and request. The app itself has no operator credentials. Keep request details private. The centre still needs to agree a lawful basis, retention periods for live data and backups, identity verification, and the process for handling any legal retention exceptions.

## Release checklist

The app has been exercised with synthetic data on local Supabase. Centre acceptance and explicit approval are required before linking a hosted project, provisioning services or deploying.

### Centre acceptance

- Approve the branding and public copy, including the rules, terms, privacy notice and contact details.
- Confirm age and category eligibility, lift technique and review rules, pull-up scoring, the relative snapshot method, and the moderation policy.
- Approve retention and deletion handling, name the people responsible for moderation and privacy requests, and confirm the backup and restore process.
- Review the current flows with centre staff. Include a screen-reader pass, high browser zoom, and testing on a physical mobile device. The automated checks cover representative rules and pages. [W3C guidance on evaluation tools](https://www.w3.org/WAI/test-evaluate/tools/)

### After hosted setup is approved

1. Choose the approved Supabase project and Vercel environment. Keep preview and production pointed at their own intended projects. In Vercel, set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `APP_ORIGIN` for the selected environment. Use the public project key and the canonical HTTPS app origin. [Vercel environment variables](https://vercel.com/docs/environment-variables)
2. In Supabase Auth, set the Site URL and allowlist the exact HTTPS `/auth/callback` for that environment. Enable email confirmation, configure the approved SMTP sender, and verify signup and password reset links on the deployed origin. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
3. From a trusted operator environment, link the approved project and preview its pending migrations as shown below. Confirm the target and compare its migration history before applying changes. Use the normal migration push with no seed flags. The migrations populate the exercise catalogue, and `supabase/seed.sql` is reserved for local synthetic members. [Supabase migration workflow](https://supabase.com/docs/guides/local-development/cli-workflows)
4. Bootstrap the first authorised moderator using the role insert above in the trusted console. Use the confirmed account’s ID. Run the app build and the deployed smoke checks before inviting members. Verify email confirmation and recovery, public opt-out, lift correction and withdrawal, and admin access.
5. If checks fail, pause rollout. Revert the application build to a compatible release and review database changes separately with the operator before applying a corrective migration or restoring data.

```sh
npx supabase login
npx supabase link --project-ref <approved-project-ref>
npx supabase migration list --remote
npx supabase db push --dry-run --remote
# After reviewing the target and pending migrations
npx supabase db push --remote
```
