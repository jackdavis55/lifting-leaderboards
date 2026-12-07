# Active Life Centre Coxhoe — Strength Leaderboard

## 1. Product scope
Build a responsive UK-English, kg-first web app for gym members to register, record actual one-repetition maximums (1RM), compare strength and track personal bests. Public visitors can browse opted-in rankings without signing in. This is a gym-specific competition, not a powerlifting federation total.

## 2. Stack and repository
- Next.js App Router, TypeScript strict mode, Tailwind CSS, accessible UI components, Supabase Postgres/Auth, @supabase/ssr, Zod, Vercel.
- Use current compatible stable versions; commit lockfile. Use npm, ESLint, Vitest and Playwright.
- Structure: `app/`, `components/`, `lib/supabase/`, `lib/ranking/`, `supabase/migrations/`, `supabase/tests/`, `tests/`, `public/branding/`.
- Provide README, `.env.example`, local Supabase setup, migrations and synthetic seed data. Never commit secrets. Use NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or supported anon key). Service credentials server-only, if needed at all.

## 3. Branding and UX
Use the official Active Life Centre Coxhoe logo supplied by the centre, stored in public/branding. Do not fabricate or scrape a logo. Until supplied, use a text wordmark and provisional charcoal, white and lime accent tokens; make palette, logo and typography configurable. Obtain brand approval before launch. Mobile-first, WCAG 2.2 AA target, keyboard navigation, visible focus, accessible tables, responsive horizontal scrolling and clear loading/empty/error states. Desktop navigation and mobile bottom navigation: Home, Rankings, My Lifts, Profile. Printable QR code linking to production URL is optional after deployment.

## 4. Accounts and profiles
Email/password registration, email verification, login, logout, password reset. Protect member/admin routes on server; use verified session identity. Onboarding requires display name (public alias), sex category, age category, bodyweight in kg and explicit public leaderboard opt-in. Email never public. Proposed adult-only launch (18+), pending centre approval. Age bands: 18–29, 30–39, 40–49, 50–59, 60–69, 70+. Collect optional age in whole years, not date of birth; validate against category. Ask members to update age annually. Sex categories: male, female, prefer not to say; latter eligible for unfiltered competition. Centre must approve eligibility and category policy. Bodyweight is positive, decimal, editable and private by default. The public tables show current profile bodyweight only with separate opt-in. Showing the lift load alongside its relative score can allow viewers to infer the bodyweight at the attempt. Disclose this before opt-in. Members can opt out at any time, export and request deletion of their data. No public profile until consent.

## 5. Exercises and lift entry
| Slug | Display name | Measurement |
|---|---|---|
| flat-bench | Flat Bench Press | Bar plus plates |
| incline-bench | Incline Bench Press | Bar plus plates |
| squat | Squat | Bar plus plates |
| deadlift | Deadlift | Bar plus plates |
| overhead-press | Overhead Press | Bar plus plates |
| weighted-pull-up | Weighted Pull Up | Added external weight only |

Record exercise, actual 1RM kg, date performed, bodyweight at attempt, optional private notes. Zero allowed only for an unassisted pull-up; assisted/negative weights excluded. No estimated 1RM in MVP. Decimal precision 2 places; reject negative, nonfinite, future dates and implausible entries using configurable bounds; flag unusual results for review rather than silently altering them. Default attempt bodyweight from profile, allow correction. Show previous PB and confirmation. History is retained; corrections supersede or withdraw attempts, never silently mutate approved results. Members should follow gym safety rules; do not encourage unsafe maximal attempts. Centre must approve lift rules (range of motion, incline angle, strict overhead press/pull-up, equipment and verification).

## 6. Ranking contract
All scores computed server-side from eligible attempts, never supplied by client. Absolute per-exercise PB = maximum load; relative per-exercise PB = maximum (load / attempt bodyweight * 100). Tie-break attempt selection by earliest performed date then stable ID. These may be different attempts; label accordingly. Overall absolute = sum of six absolute PBs. Overall Pound for Pound = sum of six best relative percentages, using each attempt's recorded bodyweight; equals total / bodyweight * 100 only when all six share the same bodyweight. This snapshot policy prevents profile edits retroactively changing rankings and is a deliberate choice requiring owner approval. Label overall relative as sum of six lift percentages, not a single-day total. Missing exercises display dash, not zero; only lifters with all six eligible lifts rank in overall tables. Show completion count for others privately. Zero-weight pull-up counts as completed. Rank descending on unrounded numeric scores; use SQL RANK() for shared ranks (1,2,2,4), stable display ordering by alias/id. Round for display only. Apply sex and age filters before ranking; age/sex filters use current profile category. Public tables default to all opted-in members, with explicit sex and age filters. Absolute and relative ranking available for all six lifts and overall; age-ranked views are filtered ranks, not age-adjusted scores. All-time PBs in MVP. Use kg and percentage labels consistently.

### Verification policy
Public competition includes submitted and verified attempts. Rejected, withdrawn and superseded attempts are excluded. Moderators can approve or reject attempts with a reason and timestamp. Members cannot verify their own attempts. Public tables omit verification labels and filters. Changes immediately affect rankings.

### Examples
At constant 80 kg, lifts 100,80,140,180,60,30 total 590 kg, relative total 737.5%. At constant 60 kg, lifts 80,60,110,140,45,25 total 460 kg, relative total 766.6667%. First wins absolute, second relative. A 100 kg lift at 80 kg = 125%; a later 105 kg at 90 kg = 116.6667%, so absolute PB and relative PB differ.

## 7. Database design
Use UUID PKs, timestamptz audit fields, foreign keys, numeric(8,2) for kg, numeric precision for scores. SQL migrations are source of truth.
- profiles: id references auth.users, display_name, sex_category, age_category, optional age_years, bodyweight_kg, public_opt_in default false, consent_at, consent_version, created_at, updated_at. Keep private.
- exercises: id, slug unique, name, sort_order, measurement_convention, active; seed six.
- lift_attempts: id, user_id, exercise_id, load_kg, bodyweight_kg, age_category_snapshot, age_years_snapshot nullable, sex_snapshot, performed_on, notes, status (submitted/verified/rejected/withdrawn/superseded), supersedes_id nullable, created_at. Constraints on load/bodyweight/date and exercise-specific zero policy via trusted write function. Prevent owner changing identity or verification fields.
- user_roles: user_id, role (admin/member); server-managed only.
- moderation_events: id, attempt_id, actor_id, action, reason, created_at; append-only, admin read.
- bodyweight_history optional: user_id, kg, measured_on, created_at; private.
Indexes: attempts(user_id,exercise_id,status,load_kg), attempts(exercise_id,status), profiles(public_opt_in,sex_category,age_category). Avoid duplicate submissions with idempotency token. Use transactional RPC for submission and moderation.

## 8. Security and privacy
Enable RLS on every exposed table. Members read own private profile/attempts and submit/withdraw via controlled RPC or server action backed by restrictive database permissions. Admin role from trusted database, never user-editable metadata. Exercise catalogue public read. The public ranking RPC returns only consented aliases, opaque public IDs, category fields, ranking scores, completion, verification flags and current profile bodyweight when separately authorised. Relative lift cells also show the selected attempt load. Email, notes, exact age and recorded attempt bodyweight remain private. Relative scores can imply bodyweight; explain during opt-in. Revoke default function execution; grant narrowly. If SECURITY DEFINER is needed, fixed empty search_path, schema-qualified names, validated parameters, least privilege and explicit output fields. No direct anonymous reads of profiles or attempts. Protect against IDOR, XSS, injection, spam and excessive submissions; rate limit auth/write endpoints. Validate server-side and in DB. Avoid public caching that retains opted-out records; invalidate or use dynamic queries. No sensitive logs. Provide privacy notice, retention policy, UK GDPR rights workflow and deletion of associated records/auth account via trusted admin process. Centre approves lawful basis and retention before launch. No real member data in development.

## 9. Routes and features
- `/`: branded hero, public stats, top rankings, sign-up CTA, rules.
- `/leaderboards`: overall table with six lift columns, total, rank, filters, absolute/relative tabs and pagination. Relative lift cells show load in kg above the percentage from the same attempt.
- `/leaderboards/[exercise]`: exercise-specific rankings, filters.
- `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback`.
- `/onboarding`, `/dashboard`: PB cards, completion, own rank, history and progress charts.
- `/my-lifts/new`, `/my-lifts`: submit, history, correction/withdrawal.
- `/profile`: update demographics, bodyweight, alias, visibility and privacy requests.
- `/admin`: moderation queue, audit history, member management, and configurable rules.
- `/rules`, `/privacy`, `/terms`: centre-approved content; clearly mark draft until approved.

## 10. Implementation interfaces
Use typed server actions for profile updates, submitAttempt, withdrawAttempt and moderateAttempt. Public read RPC get_leaderboard(exercise_slug nullable, mode, sex_filter nullable, age_filter nullable, verified_only, page_size, offset) returns rank and safe fields; allowlist inputs, cap page size, rank before pagination. get_my_stats derives own eligible PBs, history and rank; private members see progress but no public rank. Use SQL window functions/CTEs to select best attempts and aggregate six lifts. Keep a pure TypeScript ranking reference implementation for unit tests, compare with SQL fixtures. Generate Supabase types after migrations. No service role in client bundle.

## 11. Delivery phases
1. Scaffold, design tokens, auth, migrations, RLS, synthetic data and tests.
2. Onboarding, lift submission/history, PB calculation and public rankings.
3. Admin moderation, privacy flows and responsive polish.
4. End-to-end tests, accessibility checks, deployment documentation and centre acceptance.

## 12. Acceptance criteria
- Registration, verification, login/reset and onboarding work; anonymous visitors can browse safe public rankings.
- All six exercises support decimal kg; invalid loads/dates rejected; zero pull-up distinguished from missing.
- Example rankings in section 6 pass; different attempt bodyweights, ties, missing lifts, filters-before-rank, pagination and verification tested.
- Profile weight edit does not alter historical scores. Withdrawal/rejection changes PB to next eligible attempt.
- Opt-out removes all public rows; anonymous cannot query raw member records; member A cannot access member B's private data or elevate privileges; admin actions audited.
- Mobile at 320–430px and desktop usable; keyboard and contrast checks pass; tables labelled.
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, Playwright and database security tests pass (document exact commands and any blockers).
- README covers local Supabase, migrations, seed, environment, auth redirect URLs, Vercel deployment and admin bootstrap without public privilege escalation.

## 13. Owner decisions before production
Official logo/palette and usage permission; adult-only policy and age bands; sex eligibility; self-reported vs verified-only competition; lift technique rules; pull-up added-load scoring; snapshot relative total vs current-weight alternative; privacy/retention and moderation staffing. No live deployment or real-data import without approval.
