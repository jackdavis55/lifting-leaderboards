# Phase 1 implementation plan

1. Scaffold the strict TypeScript App Router app, Tailwind tokens and responsive navigation.
2. Create the Supabase schema, synthetic fixtures, restricted write RPCs and consent-filtered ranking and member-stat RPCs.
3. Wire local email/password authentication and protected routes. Provide the unavailable benchmark adapter.
4. Verify ranking and privacy contracts with unit and database tests, verify the app checks and document reproducible setup.

Use a provisional charcoal, white and lime palette with a text wordmark. Local email confirmation uses the Supabase inbox. The current repository has no Git metadata. Centre policy and licensing decisions in SPEC.md remain open. Phase 2 owns onboarding and the lift and ranking interfaces.

## Phase 1 handoff

The scaffold, initial overall ranking view, Auth routes, SQL migrations, synthetic seed, and tests are implemented. Phase 2 adds onboarding and profile forms, lift entry/history, personal stats and the full ranking views. Phase 3 adds moderation and privacy workflows. Centre approvals listed in SPEC.md remain outstanding.

## Verification results

Local Supabase applied both migrations and the synthetic seed on ports 55421–55424. Types were generated from the live local schema using Supabase Postgres Meta inside its container after the CLI's direct database connection timed out. Lint, strict typecheck, four Vitest tests, five embedded PostgreSQL tests, the Next.js production build and three Playwright tests passed. The full browser run used local signup, confirmation, login, logout and password recovery, plus real seeded public ranking rows and anonymous route protection.

## Phase 2

1. Connect private profile setup and editing to the consent-aware profile RPC and gate lift workflows on onboarding.
2. Connect lift entry, correction, withdrawal and history to the existing transactional interfaces. Show independent personal bests, completion, eligible ranks and recorded progress.
3. Add overall and exercise-specific leaderboards with mode and category filters, verification status and pagination.
4. Verify locally with synthetic accounts. Keep moderation and privacy-request workflows in Phase 3.

### Phase 2 handoff

Onboarding, profile editing, lift entry, correction, withdrawal, history, the member dashboard and overall and per-exercise rankings are implemented. Corrections inherit the original demographic snapshots and default to the recorded bodyweight. The additive correction migration was applied to local Supabase with `npx supabase migration up`, preserving existing accounts.

Verification passed for lint, strict typecheck, four unit tests, six embedded PostgreSQL tests, the Next.js build, and three Playwright tests against the local stack. The live browser run covered the account and lift lifecycle, filter controls, public opt-out, and password recovery. Phase 3 remains the next phase after review and instruction.

### Leaderboard display follow-up

Overall and exercise tables show current profile bodyweight only after separate opt-in. Applying the migration to existing local data leaves bodyweight private by default. Self-reported and verification labels and the verification filter are hidden from member-facing screens while moderation remains a later phase.

## Phase 3

1. Provide a restricted moderation queue and audit history. Keep public verification labels and filters hidden.
2. Add member JSON export and a confirmed deletion request. Use a trusted database operator for final deletion.
3. Verify admin and member permissions locally with synthetic data and document the draft retention workflow.

### Phase 3 handoff

Authorised admins can review lifts and record approval or rejection with an audit reason. Members can export their own data or request deletion from Profile. A trusted operator completes reviewed deletions separately. Public verification statements and filters remain hidden at the owner's request. The draft retention process is documented in README.md and needs centre approval.

The local migration and generated SDK types were verified. Lint, strict typecheck, the build, four unit tests, nine embedded PostgreSQL tests and three Playwright tests passed. Browser verification included moderator approval with an audit entry, private export, submission of a deletion request and final deletion of the synthetic account.

### Scope update

External comparison features are deferred at the owner’s request. The next delivery phase covers end-to-end acceptance, accessibility and deployment documentation.

## Acceptance and release preparation

1. Check keyboard access, mobile and desktop reflow, and representative WCAG rules in Chromium.
2. Run existing unit, database and browser workflows against local synthetic data.
3. Document the approved deployment sequence and remaining centre decisions. Keep this phase local.

### Acceptance results

Lint, strict typecheck, three unit tests, nine embedded PostgreSQL tests, five Chromium tests and the production build passed. Chromium covered 320, 375, 430 and 1280 px layouts, keyboard skip and scroll behaviour, representative axe checks on public and signed-in pages, and the synthetic member lifecycle. The production build served the opted-in leaderboard and denied anonymous exports in a loopback smoke test. The local migration history matches all six migration files.

The README documents centre acceptance, hosted Auth setup, migration preview and release checks. Centre sign-off, approved branding and policies, and manual assistive technology review are still pending. Hosted Supabase and Vercel were left untouched.
