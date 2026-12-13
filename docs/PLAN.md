# Build Plan

The single source of truth for what is done and what is next.

**How to use this file**
- Work top to bottom. Finish a phase's "Done when" checks before you start the next phase.
- Tick a box (`[x]`) as soon as its task is finished and verified, in the same change as the code.
- If a task changes scope, edit it here. Do not leave the plan stale.
- Record any non-obvious choice in [DECISIONS.md](DECISIONS.md).
- Add one line to the session log at the bottom at the end of each working session.

**Status:** Phase 1 code done; waiting on manual sign-in and install checks. Phase 0 has one task deferred (flatmate test user).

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
- [x] Add dependencies: `@supabase/supabase-js`, `@tanstack/react-query`, `react-router-dom`, `tailwindcss` (v4, `@tailwindcss/vite`), `vite-plugin-pwa`
- [x] Add dev dependencies: `vitest`, `@testing-library/react`, `jsdom`, `supabase` (CLI)
- [x] `src/lib/supabase.ts`: typed client from env vars
- [x] `src/lib/database.types.ts`: hand-written from the migration for now (D9)
- [ ] Run `pnpm exec supabase login`, then `pnpm gen:types` to replace the hand-written types
- [x] `src/lib/money.ts` + `money.test.ts`: `parseRupees`, `formatINR`, `toRupeeString`, `splitEqual`, `sumPaise`
- [x] `src/auth/AuthProvider.tsx`: session state via `getSession` + `onAuthStateChange`
- [x] `src/auth/RequireAuth.tsx`: route guard that redirects to `/login`
- [x] `LoginPage` with "Continue with Google" (`signInWithOAuth`, `redirectTo: window.location.origin`)
- [x] App shell: bottom nav (Home, Activity, Add, Reports, Settings), logout in Settings; placeholder screens for later phases
- [x] PWA manifest (name, short_name, icons 192/512 + maskable, theme_color, `display: standalone`) and an app-shell-only service worker

**Done when:** Google login works for both users, a `profiles` row exists for each, the app installs on Android Chrome, logout works, and `pnpm test` passes.

- [x] `pnpm test`, `pnpm build`, `pnpm lint` pass
- [ ] Manual: sign in with Google on `pnpm dev`; Home greets you by name (proves the `profiles` row); sign out works
- [ ] Manual: install on Android Chrome (needs HTTPS: use the Phase 5 deploy or a tunnel); flatmate sign-in waits on the deferred test-user step

## Phase 2: Accounts + categories

- [ ] `useAccounts()` reads `account_balances` (balance) and joins with `accounts` as needed
- [ ] Accounts screen: list with balances, create/edit (name, type, opening balance), archive (no delete)
- [ ] `useCategories(kind)`: system + own + flatmate's categories
- [ ] Categories screen: system categories read-only; own categories create/edit/archive; icon + color
- [ ] `AmountInput` component (wraps shadcn `Input`, `inputMode="decimal"`, ₹ prefix): parses to paise with `parseRupees`, never a float

**Done when:** a new card account shows its opening balance, and a custom category appears in the picker.

## Phase 3: Personal transactions + list

- [ ] `src/features/transactions/api.ts`: `saveTransaction(payload)` wraps `supabase.rpc('save_transaction')`; `softDeleteTransaction(id)`
- [ ] Payload builders for `expense` and `income` (see [DATABASE.md](DATABASE.md#payload-per-transaction-type))
- [ ] Add form: type toggle (expense/income), amount, account, category, date (default today), description, notes
- [ ] Transaction list: grouped by date, newest first, paginated; shows my share and the category icon
- [ ] Tap a row to edit (same form, passes `id`); delete with confirm, then sets `deleted_at`
- [ ] After any write, invalidate the `transactions`, `accountBalances`, `memberBalances` and `spending` queries

**Done when:** an expense lowers the account balance, income raises it, edits persist, and a deleted row disappears from the list and the balances.

## Phase 4: Flat group + shared expenses

- [ ] `useMyGroup()`: the single "Flat" group with its members (profiles)
- [ ] Group setup screen: create the group, add the flatmate by email (`add_group_member`), and show the "they must sign in once first" error clearly
- [ ] Shared expense form, payers section: one or more people with an amount each; account picker only on my own row
- [ ] Shared expense form, split section: `equal` (checkbox per member) and `exact` (amount per member)
- [ ] Live "remaining ₹X" for both the payers and the splits; Save stays disabled until both sum to the total
- [ ] List and detail show "Rahul paid ₹X" for the other person, with no account
- [ ] `group_expense` payload builder plus unit tests for the equal split (leftover paise rule)

**Done when:** both users see the same bill; when the flatmate edits it, my account stays attached; `member_balances` shows the right net.

## Phase 5: Balances, loans, settle-up

- [ ] Home balance card from `member_balances` (my row in the flat group, plus the `group_id IS NULL` loans row)
- [ ] Loan form: lend (I pay from my account, the split is the flatmate) and borrow (the flatmate pays, the split is me)
- [ ] Profile settings: `upi_id`, `preferred_upi_app`
- [ ] `src/lib/upi.ts` + tests: build the `upi://pay` link, the Android intent URL per app, and amount formatting (`rupees.2dp`)
- [ ] Settle-up page, Android: preferred app intent → `upi://pay` chooser → QR code + copy UPI ID
- [ ] Settle-up page, iOS: QR code + UPI ID first
- [ ] On return, ask "Did the payment go through?"; insert into `settlements` only after "Yes"
- [ ] Manual settlement (cash / bank transfer) without UPI
- [ ] Deploy to HTTPS (Vercel or Netlify); add the production URL to the Supabase Redirect URLs

**Done when:** a real ₹1 UPI settlement between the two phones works end to end and both balance cards update.

## Phase 6: Recurring transactions

- [ ] **First:** migration `0002` to fix the `run_due_recurring` issue (see [DATABASE.md](DATABASE.md#known-issues))
- [ ] Recurring rule form: reuses the transaction form to build `template`, then frequency, interval, start date (monthly rules default to the 1st), optional end date
- [ ] Rules list: pause/resume (`is_active`), edit, show next run date
- [ ] Call `run_due_recurring()` once per app open after login; invalidate queries if it returns > 0

**Done when:** a rule with a past start date backfills each due date exactly once, and reopening the app on both phones creates no duplicates and no errors.

## Phase 7: Reports, filters, export

- [ ] Reports screen: month picker, spend by category from `spending_by_category`, personal/shared/all toggle (chart library chosen then; log it in DECISIONS)
- [ ] Month total and comparison with the previous month
- [ ] Transaction filters: date range, type, account, category, text search on the description
- [ ] CSV export: transactions (with my share and what I paid) and settlements, generated client-side

**Done when:** the report totals match the transaction list for the same month and filter, and the CSV opens cleanly in a spreadsheet.

## After the MVP (not now)

See "Deliberately out of the MVP" and "Later growth ideas" in [../CLAUDE.md](../CLAUDE.md). Before adding more users, tighten the payers/splits RLS (see [DATABASE.md](DATABASE.md#known-issues)).

---

## Session log

One line per session: date, what was done, what is next.

- 2026-12-13: Set up shadcn/ui (D13); existing screens moved to its components.
- 2026-12-13: Switched to pnpm only (D12).
- 2026-12-13: Phase 1 code done (scaffold, auth, shell, PWA, money utils with 26 tests). Next: manual login check, then Phase 2.
- 2026-12-13: Phase 0 done except flatmate test user (deferred). git init, .gitignore, .env.example/.env.local. Waiting on the manual dashboard steps and the anon key.
- 2026-12-13: Planning. Wrote PLAN, CONVENTIONS, DATABASE, DECISIONS. Next: Phase 0.
