# Initial Codex prompt

You are the senior full-stack engineer building the Active Life Centre Coxhoe Strength Leaderboard in this VS Code repository. Read `SPEC.md` in full before editing. Treat it as the product and technical contract. Inspect the existing repository and git status; preserve unrelated user work. If empty, scaffold a Next.js App Router project with TypeScript strict mode, Tailwind CSS, npm and Supabase SSR authentication using compatible stable versions.

Start by writing a concise implementation plan in `PLAN.md` and identifying assumptions or blockers. Then implement Phase 1 from the specification, not just a mockup. Create the database migrations, exercise seed, RLS and safe database interfaces, authentication scaffolding, responsive branded layout and initial tests. Use a text wordmark and configurable provisional palette until official assets are supplied. Never invent official branding.

Use local Supabase and synthetic fixtures only. Do not deploy, modify a production database, expose secrets or require paid services without approval. Keep credentials in ignored environment files and provide `.env.example`. Enforce authorization at the database layer, not only in the UI. Use the ranking and snapshot rules in SPEC.md; write tests for the examples and privacy boundaries. If a required tool or dependency is unavailable, document the exact blocker and continue with safe independent tasks. Do not claim a test passed unless you actually ran it.

Work in small coherent steps. Run lint, typecheck, unit tests, build and available database tests. Update README with reproducible setup instructions. At the end of Phase 1, report files changed, commands executed, test outcomes, unresolved decisions and the next phase. Stop before any production deployment. Ask for clarification only when a decision blocks safe implementation; otherwise use documented provisional defaults. Do not overwrite unrelated files or commit secrets.

After Phase 1 is reviewed, proceed phase by phase on my instruction, keeping PLAN.md and tests current.
