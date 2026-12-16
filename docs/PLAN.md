# Build Plan

The single source of truth for what is done and what is next.

**How to use this file**
- Work top to bottom. Finish a phase's "Done when" checks before you start the next phase.
- Tick a box (`[x]`) as soon as its task is finished and verified, in the same change as the code.
- If a task changes scope, edit it here. Do not leave the plan stale.
- Record any non-obvious choice in [DECISIONS.md](DECISIONS.md).
- Add one line to the session log at the bottom at the end of each working session.

**Status:** Phase 3 code done on branch `phase-3-transactions` (branched from `phase-2-accounts-categories`); waiting on manual checks. Earlier manual checks and the Phase 0 flatmate test user are still open.

---

## Phase 0: Prerequisites (manual)

- [x] Supabase → Authentication → URL Configuration: set Site URL to `http://localhost:5173` and add it to Redirect URLs
- [ ] Google Cloud → Google Auth Platform → Audience → Test users: add the flatmate's Gmail (**deferred**; needed before the flatmate signs in and before Phase 4 `add_group_member`)
- [x] Create `.env.example` (committed) and `.env.local` (ignored) with `VITE_SUPABASE_URL` set
- [x] Paste the anon key into `.env.local` as `VITE_SUPABASE_ANON_KEY` (Supabase → Project Settings → API)
- [x] `git init` (branch `main`), with a `.gitignore` that covers `.env*` (except `.env.example`), `node_modules`, `dist`

**Done when:** `.env.local` exists, is ignored by git, and both Gmail accounts are test users.

## Phase 1: Scaffold + auth

- [x] Scaffold from the Vite `react-ts` template
- [x] Add dependencies: `@supabase/supabase-js`, `@tanstack/react-query`, `react-router-dom` (now TanStack Router, D16), `tailwindcss` (v4, `@tailwindcss/vite`), `vite-plugin-pwa`
- [x] Add dev dependencies: `vitest`, `@testing-library/react`, `jsdom`, `supabase` (CLI)
- [x] `src/lib/supabase.ts`: typed client from env vars
- [x] `src/lib/database.types.ts`: generated from the live project with `pnpm gen:types` (D9 resolved)
- [x] `src/lib/money.ts` + `money.test.ts`: `parseRupees`, `formatINR`, `toRupeeString`, `splitEqual`, `sumPaise`
- [x] `src/auth/AuthProvider.tsx`: session state via `getSession` + `onAuthStateChange`
- [x] Route guard that redirects to `/login` (now `beforeLoad` in `src/routes/_app.tsx`, D16)
- [x] `LoginPage` with "Continue with Google" (`signInWithOAuth`, `redirectTo: window.location.origin`)
- [x] App shell: bottom nav (Home, Activity, Add, Reports, Settings), logout in Settings; placeholder screens for later phases
- [x] PWA manifest (name, short_name, icons 192/512 + maskable, theme_color, `display: standalone`) and an app-shell-only service worker

**Done when:** Google login works for both users, a `profiles` row exists for each, the app installs on Android Chrome, logout works, and `pnpm test` passes.

- [x] `pnpm test`, `pnpm build`, `pnpm lint` pass
- [ ] Manual: sign in with Google on `pnpm dev`; Home greets you by name (proves the `profiles` row); sign out works
- [ ] Manual: install on Android Chrome (needs HTTPS: use the Phase 5 deploy or a tunnel); flatmate sign-in waits on the deferred test-user step

## Phase 2: Accounts + categories

- [x] `useAccounts()` reads `account_balances` (it already has name, type, opening balance, archived); `useSaveAccount()`
- [x] Accounts screen (`/settings/accounts`): net balance card, list with balances, create/edit drawer (name, type, opening balance, "amount I owe" switch for negative openings), archive (no delete), archived section
- [x] `useCategories()` (all visible, for lookups), `useCategoryMap()`, `useCategoryOptions(kind)` (picker: mine first, then system; no archived, no flatmate's)
- [x] Categories screen (`/settings/categories`): Expense/Income tabs, "Yours" editable + "Defaults" read-only, create/edit drawer with emoji + color presets, archive
- [x] `AmountInput` component (shadcn `InputGroup`, `inputMode="decimal"`, ₹ prefix): reports text + paise via `parseRupees`, never a float

**Done when:** a new card account shows its opening balance, and a custom category appears in the picker.

- [x] `pnpm test` (31), `pnpm build`, `pnpm lint` pass
- [x] Apply [0002_grants.sql](../supabase/migrations/0002_grants.sql) (fixes `42501 permission denied` on every table)
- [ ] Manual: add a bank account and a credit card with dues; balances and net total are right; edit and archive work; a duplicate name shows "That name is already in use."
- [ ] Manual: add an expense category; it shows under "Yours"; archive hides it from `useCategoryOptions` (checked in Phase 3 picker)

## Phase 3: Personal transactions + list

- [x] `src/features/transactions/api.ts`: `saveTransaction(payload)` wraps `supabase.rpc('save_transaction')`; `softDeleteTransaction(id)`; `listTransactions(page)` / `getTransaction(id)` with embedded payers + splits
- [x] Payload builders for `expense` and `income` (`payload.ts`, tested; `display.ts` for my amount/account) (see [DATABASE.md](DATABASE.md#payload-per-transaction-type))
- [x] Add form (`/add`, `/add?type=income`): type toggle, amount, description, category (drawer grid picker), account, date (native picker, default today), notes
- [x] Transaction list (`/transactions`): grouped by day with day totals, newest first, 30 per page with infinite scroll; shows my share, category icon, category · account
- [x] Tap a row to open `/transactions/$id` (route `_app/transactions/$id.tsx`) to edit (same form, passes `id`); delete with confirm (`AlertDialog`), then sets `deleted_at`
- [x] After any write, invalidate the `transactions`, `accountBalances`, `memberBalances` and `spending` queries

**Done when:** an expense lowers the account balance, income raises it, edits persist, and a deleted row disappears from the list and the balances.

- [x] `pnpm test` (51), `pnpm build`, `pnpm lint` pass; list and form checked in screenshots at 360px (light/dark)
- [ ] Manual: add an expense and an income; check the account balances move; edit one; delete one (gone from list and balance)

## Phase 4: Flat group + shared expenses

- [x] `useMyGroup()`: the single "Flat" group with its members (profiles)
- [x] Group setup screen: create the group, add the flatmate by email (`add_group_member`), and show the "they must sign in once first" error clearly
- [x] Shared expense form, payers section: one or more people with an amount each; account picker only on my own row
- [x] Shared expense form, split section: `equal` (checkbox per member) and `exact` (amount per member)
- [x] Live "remaining ₹X" for both the payers and the splits; Save stays disabled until both sum to the total
- [x] List and detail show "Rahul paid ₹X" for the other person, with no account
- [x] `group_expense` payload builder plus unit tests for the equal split (leftover paise rule)

**Done when:** both users see the same bill; when the flatmate edits it, my account stays attached; `member_balances` shows the right net.

- [x] `pnpm test`, `pnpm build`, `pnpm lint` pass
- [ ] Manual: create the flat in Settings → Flat (needs the flatmate as a Google test user and signed in once before adding them)
- [ ] Manual: add a shared bill each way (I paid / flatmate paid), edit it from the other account, check `member_balances`

Added after the MVP build:

- [x] "Make this a shared expense" on the edit screen of a personal expense (D24)
- [ ] Manual: convert a personal expense; the account balance stays the same, the flatmate balance and Reports change

## Phase 5: Balances, loans, settle-up

- [x] Home balance card from `member_balances` (my row in the flat group, plus the `group_id IS NULL` loans row)
- [x] Loan form: lend (I pay from my account, the split is the flatmate) and borrow (the flatmate pays, the split is me)
- [x] Profile settings: `upi_id`, `preferred_upi_app`
- [x] `src/lib/upi.ts` + tests: build the `upi://pay` link, the Android intent URL per app, and amount formatting (`rupees.2dp`)
- [x] Settle-up page, Android: preferred app intent → `upi://pay` chooser → QR code + copy UPI ID
- [x] Settle-up page, iOS: QR code + UPI ID first
- [x] On return, ask "Did the payment go through?"; insert into `settlements` only after "Yes"
- [x] Manual settlement (cash / bank transfer) without UPI
- [ ] Deploy to HTTPS on GitHub Pages (D23; base path and `.github/workflows/deploy.yml` are ready): enable Pages, set the two `VITE_SUPABASE_*` repository variables, add `https://deepanwar.github.io/expense-tracker-pwa-new/` to the Supabase Redirect URLs

**Done when:** a real ₹1 UPI settlement between the two phones works end to end and both balance cards update.

- [x] `pnpm test`, `pnpm build`, `pnpm lint` pass
- [ ] Manual: real ₹1 UPI settlement between the two phones (needs the deploy and the flatmate signed in)

## Phase 6: Recurring transactions

- [x] **First:** a new migration to fix the `run_due_recurring` issue (`0003_run_due_recurring_fix.sql`, applied) (see [DATABASE.md](DATABASE.md#known-issues))
- [x] Recurring rule form: reuses the transaction form to build `template`, then frequency, interval, start date (monthly rules default to the 1st), optional end date
- [x] Rules list: pause/resume (`is_active`), edit, show next run date
- [x] Call `run_due_recurring()` once per app open after login; invalidate queries if it returns > 0

**Done when:** a rule with a past start date backfills each due date exactly once, and reopening the app on both phones creates no duplicates and no errors.

- [x] `pnpm test`, `pnpm build`, `pnpm lint` pass
- [ ] Manual: rule with a past start date backfills once; reopening the app adds nothing; the flatmate's app opens without errors

## Phase 7: Reports, filters, export

- [x] Reports screen: month picker, spend by category from `spending_by_category`, personal/shared/all toggle (chart library chosen then; log it in DECISIONS)
- [x] Month total and comparison with the previous month
- [x] Transaction filters: date range, type, account, category, text search on the description
- [x] CSV export: transactions (with my share and what I paid) and settlements, generated client-side

**Done when:** the report totals match the transaction list for the same month and filter, and the CSV opens cleanly in a spreadsheet.

- [x] `pnpm test`, `pnpm build`, `pnpm lint` pass
- [ ] Manual: tap a category in Reports; the Activity list for that month and category adds up to the same amount
- [ ] Manual: the account filter returns both expenses paid from the account and income into it (its query uses PostgREST embedded-null filtering, not yet run against the live API)
- [ ] Manual: both CSVs open cleanly in Excel / Google Sheets

## Phase 8: Multiple groups

- [x] Migration [0004_groups.sql](../supabase/migrations/0004_groups.sql): archiving, `group_spending` view, and the write rules needed for more than two people (D25). Tested on a local Postgres
- [x] Apply 0004 to the live project (2026-12-16) and run `pnpm gen:types`
- [x] Groups list, new group, members, rename, archive
- [x] Group page: summary, balances, who pays whom, transactions and payments
- [x] Group and person pickers in the shared, loan and recurring forms; settle up per person and group
- [x] Group field always visible, with member names; a group with only me asks to add people (it used to be left out silently)
- [x] Home per-group balances; Activity group filter and group names

**Done when:** a group of three or more can add bills, see the same suggestions on every phone, and settle to zero.

- [x] `pnpm test`, `pnpm build`, `pnpm lint` pass; main flows run in a browser with four users against a local database
- [ ] Manual: on the live app, create a group, add a bill, and check the balances on two phones

## After the MVP (not now)

See "Deliberately out of the MVP" and "Later growth ideas" in [../CLAUDE.md](../CLAUDE.md). The payers/splits write rules were tightened in migration 0004.

---

## Session log

One line per session: date, what was done, what is next.

- 2026-12-16: Phase 8 (multiple groups) built, migration 0004 applied to the live project, deployed. Next: the manual checks on two phones.
- 2026-12-16: Live on GitHub Pages. Added "Make this a shared expense" (D24). Next: confirm Google sign-in on the live site, then the manual checks.
- 2026-12-15: GitHub Pages setup (D23): configurable base path, deploy workflow, 404 fallback for deep links. Next: enable Pages, set the repository variables, add the Supabase redirect URL, then the manual checks.
- 2026-12-13: Phase 7 code on branch `phase-7-reports`: Reports (month picker, my-share total vs last month, ranked category bars, All/Personal/Shared), Activity search + filters in the URL, CSV export of transactions and settlements. Next: manual checks, deploy, the real ₹1 UPI test.
- 2026-12-13: Phase 6 code on branch `phase-6-recurring`: migration 0003 applied (own rules only, local date, per-rule errors, no month drift), Settings → Recurring list with pause/resume, rule editor reusing the transaction forms, run on app open. Next: manual backfill check, then Phase 7.
- 2026-12-13: Phase 5 code on branch `phase-5-balances-settle`: home balance card, loans (Add → Loan), UPI settings, settle-up page (Android intent / chooser / QR, iOS QR first, confirm before recording), manual payments, payment history. Next: deploy to HTTPS, then the real ₹1 test.
- 2026-12-13: Phase 4 code on branch `phase-4-shared-expenses`: flat group screen, shared expense form (single/multiple payers, equal/exact split, live remaining), shared edit, "Rahul paid ₹X · you owe ₹Y" list lines. Manual checks wait on the flatmate test user.
- 2026-12-13: Phase 3 built: transaction list, add/edit form, category picker, soft delete, `lib/dates.ts`. Next: manual checks, then Phase 4.
- 2026-12-13: shadcn conformance pass (D18).
- 2026-12-13: Mobile-first pass (D17): phone-sized shadcn defaults, raised Add tab, safe areas, keyboard-aware viewport; checked screenshots at 360 and 390 widths.
- 2026-12-13: Committed Phase 2 (`f598bd6`). Added dark theme (D15). Switched to TanStack Router (D16).
- 2026-12-13: CLI linked. Marked 0001 as applied in remote history (`migration repair`), pushed 0002, verified grants with `has_table_privilege`. Switched to generated types, which caught `account_balances` having no `opening_balance` column; `listAccounts` now reads it from `accounts`.
- 2026-12-13: Found missing GRANTs (`42501` on `profiles`); wrote `0002_grants.sql` (D14).
- 2026-12-13: Initial commit on `main`. Phase 2 built on branch `phase-2-accounts-categories` (accounts + categories screens, AmountInput). Next: manual checks, then Phase 3.
- 2026-12-13: Set up shadcn/ui (D13); existing screens moved to its components.
- 2026-12-13: Switched to pnpm only (D12).
- 2026-12-13: Phase 1 code done (scaffold, auth, shell, PWA, money utils with 26 tests). Next: manual login check, then Phase 2.
- 2026-12-13: Phase 0 done except flatmate test user (deferred). git init, .gitignore, .env.example/.env.local. Waiting on the manual dashboard steps and the anon key.
- 2026-12-13: Planning. Wrote PLAN, CONVENTIONS, DATABASE, DECISIONS. Next: Phase 0.
