# Agent Instructions

This file is for AI coding tools that read `AGENTS.md` (Codex, Cursor, Gemini CLI and others).

The project context lives in [CLAUDE.md](CLAUDE.md). Read it first, then follow its "Working docs" section:

- [docs/PLAN.md](docs/PLAN.md): what to build next (first unticked task)
- [docs/CONVENTIONS.md](docs/CONVENTIONS.md): how to write the code
- [docs/DATABASE.md](docs/DATABASE.md): payload shapes, write paths, known schema issues
- [docs/DECISIONS.md](docs/DECISIONS.md): why things are the way they are

Non-negotiable rules:
- Use pnpm only (`pnpm install`, `pnpm add`, `pnpm exec`). Never npm/npx; never commit `package-lock.json`.
- Build UI from shadcn/ui components in `src/components/ui` (add missing ones with `pnpm dlx shadcn@latest add <name>`); use theme tokens, not raw Tailwind colors.
- Mobile-first: design at 360px wide; forms in bottom drawers; 44px tap targets (already the component defaults).
- Money is integer paise; never use floats.
- Create and edit transactions only through the `save_transaction` RPC.
- Never hard-delete transactions or settlements; set `deleted_at`.
- Never commit `.env.local` or use the Supabase service_role key in the frontend.
