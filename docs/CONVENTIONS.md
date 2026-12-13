# Code Conventions

How code in this repo is written. Follow these unless a decision in [DECISIONS.md](DECISIONS.md) says otherwise.

## Stack

pnpm (pinned via `packageManager`; `devEngines` makes `npm install` fail). React + Vite + TypeScript (strict), Tailwind CSS v4, shadcn/ui (Radix), TanStack Query v5, React Router, Supabase JS v2, `vite-plugin-pwa`, Vitest.

## Folder layout

```
src/
  lib/          supabase.ts, database.types.ts (generated), money.ts, upi.ts, dates.ts, queryKeys.ts
  auth/         AuthProvider.tsx, RequireAuth.tsx, useSession.ts, LoginPage.tsx
  components/   app-level shared components (AppShell, PageHeader, AmountInput)
    ui/         shadcn/ui components (generated; see UI below)
  features/
    accounts/   api.ts, hooks.ts, AccountsPage.tsx, AccountForm.tsx
    categories/
    transactions/  api.ts, hooks.ts, payload.ts (+ payload.test.ts), TransactionForm.tsx, TransactionList.tsx
    group/
    balances/
    settle/
    recurring/
    reports/
  routes.tsx
  main.tsx
supabase/migrations/   numbered SQL files, never edited after they are applied
docs/                  PLAN, CONVENTIONS, DATABASE, DECISIONS
```

Each feature folder owns its own `api.ts` (raw Supabase calls), `hooks.ts` (TanStack Query wrappers) and components. Components never call `supabase` directly; they use hooks.

## Money

- All amounts are **integer paise** (`number` in TS; ₹1 = 100). Safe up to ₹90 trillion, so `number` is fine; never use a float value.
- Parse user input with `parseRupees("1,234.5") → 123450` (returns `null` for invalid input or more than 2 decimals). It uses string handling. Never `parseFloat(x) * 100` (`0.29` becomes `28.999…`).
- For UPI `am` and CSV, use `toRupeeString(paise) → "1234.50"`.
- Format only at display time with `formatINR(paise)` (`Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`).
- Equal split: `splitEqual(total, userIds, payerId)` gives `floor(total / n)` to each person and the leftover paise to the payer (or the first person if the payer is not in the split). The shares must sum exactly to the total; a unit test asserts it.
- Percent/shares splits (later): resolve in the client the same way, with leftover paise to the payer.

## Data access

- **Create/edit expense, income, loan, group_expense:** only through `supabase.rpc('save_transaction', { p })`. Never insert into `transactions`, `transaction_payers` or `transaction_splits` directly.
- **Delete a transaction or settlement:** `update({ deleted_at: new Date().toISOString() })`. There is no hard delete.
- **Balances and reports:** read the views (`account_balances`, `member_balances`, `spending_by_category`). Never compute or store a balance in the client except for a live form preview.
- **Accounts:** only ever set `account_id` on the current user's own payer row or settlement side.
- Every list query filters `deleted_at is null` where the table has that column.
- Throw on Supabase errors in `api.ts` (`if (error) throw error`) so TanStack Query surfaces them.

## TanStack Query

- Query keys live in `src/lib/queryKeys.ts` as factory functions, e.g. `qk.transactions(filters)`, `qk.accountBalances()`.
- After any money write, invalidate: `transactions`, `accountBalances`, `memberBalances`, `spending`. Put this in one helper, `invalidateMoney(queryClient)`.
- No optimistic updates for money writes in the MVP; show a pending state instead.

## Types

- Generate DB types; do not hand-write table types:
  ```sh
  pnpm exec supabase gen types typescript --project-id pnbdytimkrqkbeasaduj > src/lib/database.types.ts
  ```
  This is `pnpm gen:types`. It needs `pnpm exec supabase login` once. Rerun after every migration. Until then the file is hand-written (D9).
- The `save_transaction` payload has a hand-written type in `features/transactions/payload.ts` (the RPC takes `jsonb`, so the generated type is just `Json`).

## Auth

- `useSession()` gives `{ session, user, loading }`; `useUser()` returns the user and is only for components under `<RequireAuth>`.
- Sign-in and sign-out go through `signInWithGoogle()` and `signOut()` in `src/auth/useSession.ts`.
- New signed-in screens are child routes of `<AppShell>` in `src/routes.tsx`.

## Dates

- `txn_date` is a plain `date` (`YYYY-MM-DD`) in local time. Build it from local date parts, not `toISOString()` (that shifts to UTC and can change the day in IST).
- Timestamps (`created_at`, `deleted_at`) are ISO strings.

## UI

### shadcn/ui
- Config: `components.json` (style `radix-nova`, base color neutral, CSS variables, lucide icons). Theme tokens live in `src/index.css`; the brand `--primary` is teal to match the PWA `theme_color`.
- **Use shadcn components first.** Before writing a custom control, check `src/components/ui/`. If the one you need is missing, add it: `pnpm dlx shadcn@latest add <name>`. Don't hand-copy component code from the website.
- Installed: button, card, input, label, field, select, checkbox, toggle, toggle-group, tabs, dialog, drawer, alert-dialog, sheet, sonner, skeleton, separator, avatar, badge, spinner, empty.
- Files in `src/components/ui/` are generated. Edit them only for app-wide changes (they are ours to own), and keep edits small so a re-add with `--overwrite` is easy to diff.
- Import with the `@/` alias: `import { Button } from '@/components/ui/button'`. Class merging: `cn()` from `@/lib/utils`.
- Use theme tokens (`bg-background`, `text-muted-foreground`, `text-primary`, `text-destructive`, `border`), not raw palette colors (`slate-500`, `red-600`). This keeps dark mode possible later.
- Icons: `lucide-react` (`XxxIcon` names).
- Patterns:
  - Forms: `Field`, `FieldLabel`, `FieldError` + `Input`/`Select`. Amount fields wrap `Input` in `AmountInput`.
  - Mobile bottom sheets (add form, pickers): `Drawer`. Destructive confirms (delete): `AlertDialog`.
  - Feedback after saves and errors: `toast()` from `sonner` (the `<Toaster>` is mounted in `main.tsx`).
  - Loading: `Skeleton` for content, `Spinner` inside buttons. Empty lists: `Empty`.
  - Segmented choices (expense/income, equal/exact): `ToggleGroup` or `Tabs`.

### Layout
- Mobile-first; design for a 360px-wide screen. Bottom navigation, large tap targets (min 44px).
- Amount inputs use `inputMode="decimal"`.
- Show the other person's payments as "Rahul paid ₹X" with no account.
- Error messages from `save_transaction` are user-readable; show them as is.

## Testing

- Vitest unit tests are required for `lib/money.ts`, `lib/upi.ts` and every payload builder.
- UI is tested manually against the "Done when" checks in [PLAN.md](PLAN.md).
- `pnpm test`, `pnpm build` (includes `tsc -b`) and `pnpm lint` (oxlint) must pass before a phase is ticked.

## Secrets and security

- Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` go in `.env.local`. Never commit them. Never use the service_role key in the frontend.
- RLS is the security boundary. Never rely on client-side filtering to hide another user's data.

## Migrations

- New schema changes go in a new file `supabase/migrations/000N_<name>.sql`. Never edit an applied migration.
- Changes must be additive (new columns, functions, policies). Do not reshape existing data.
- After applying: regenerate types, then update [DATABASE.md](DATABASE.md).

## Git

- Small commits, one task from PLAN.md per commit where possible. Conventional Commits style (`feat:`, `fix:`, `chore:`, `docs:`).
