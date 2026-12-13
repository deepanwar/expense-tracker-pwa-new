# Expense Tracker PWA — Project Context

Context handed over from a planning session. Read this before writing code.

## Working docs (read before each task)
| File | What it holds |
|---|---|
| [docs/PLAN.md](docs/PLAN.md) | Phased checklist and current status. **Start here: find the first unticked task.** |
| [docs/CONVENTIONS.md](docs/CONVENTIONS.md) | Folder layout, money/date handling, data access, query keys, testing |
| [docs/DATABASE.md](docs/DATABASE.md) | Exact payload shapes per transaction type, write paths, views, RLS summary, **known schema issues** |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Decision log (why things are the way they are) |

### Workflow rules
1. Work on the first unticked task in `docs/PLAN.md` unless the user names another.
2. When a task is finished and verified, tick it in `docs/PLAN.md` in the same change.
3. When you choose between real alternatives, add an entry to `docs/DECISIONS.md`.
4. Schema changes go in a new numbered migration; then regenerate types and update `docs/DATABASE.md`.
5. At the end of a session, add one line to the session log at the bottom of `docs/PLAN.md`.
6. Before ticking a phase: `pnpm test`, `pnpm build` and `pnpm lint` pass, and the phase's "Done when" checks are met.

## What we're building
A **mobile-first progressive web app (PWA)** expense manager (phones are the main target; see `docs/CONVENTIONS.md#mobile-first-d17`) for **personal use plus one flatmate**, designed so it can later grow into a multi-user Splitwise-style app.

- Personal expenses and income across multiple **accounts** (cash, bank, credit card, wallet)
- **Categories** (17 system defaults seeded, users can add their own)
- One shared **group** ("Flat") with **shared expenses**
- **Multiple payers** per expense, and one payer paying from several accounts
- **Splitting**: equal and exact for the MVP; percent and shares already supported by the schema
- **Lend / borrow** between the two users
- **Balances** ("Flatmate owes you ₹X") and **settlements**, with a UPI deep-link "Settle up" button
- **Recurring transactions** (rent, wifi, maid, gas cylinder)
- Basic **reports** (monthly spend by category, personal vs shared) and search/filters
- CSV export as a backup

### Deliberately out of the MVP
Debt simplification, invites/roles/multiple groups, placeholder (unregistered) users, settlement confirmation flow, offline sync, push notifications, activity log, multi-currency, budgets, receipts, app lock, import. **Keep the schema as-is, so these can be added later without migrations that reshape data.**

## Tech stack
- **Frontend:** React + Vite + TypeScript, `vite-plugin-pwa` (installable app; internet required for the MVP, no offline sync yet)
- **Backend:** Supabase (Postgres, Auth, Row Level Security). No custom server.
- **Auth:** Google sign-in only (via Supabase Auth)
- **UI:** Tailwind CSS v4 + **shadcn/ui** (Radix base, `radix-nova` style, lucide icons), TanStack Query for data fetching. See `docs/CONVENTIONS.md#ui`.
- **Package manager: pnpm only** (pinned in `package.json` `packageManager`). Never use `npm`/`npx` or commit `package-lock.json`. Use `pnpm add`, `pnpm exec`, `pnpm dlx`.

## Supabase project (already set up)
- Org / project: `deepanwar's Org` / `expense-tracker` (Free plan)
- Project ref: `pnbdytimkrqkbeasaduj`
- API URL: `https://pnbdytimkrqkbeasaduj.supabase.co`
- The anon key comes from Supabase → Project Settings → API. Put it in `.env.local` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. **Never commit keys, and never use the service_role key in the frontend.**
- **The schema is already applied** (see `supabase/migrations/0001_init.sql`). It was verified: 10 tables (all with RLS on), 3 views, 11 functions, 19 policies, 17 seed categories, signup trigger in place.

## Google sign-in (already set up)
- Google Cloud account: deepakpanwar4864@gmail.com, project `expense-tracker` (id `expense-tracker-517612`)
- Google Auth Platform: app "Expense Tracker", External, **Testing mode**. Only test users can sign in. Test users so far: deepakpanwar4864@gmail.com. **The flatmate's Gmail still needs adding** (Google Cloud → Google Auth Platform → Audience → Test users).
- OAuth Web client "Expense Tracker Web", Client ID `597305586848-ibbdgai0n8jokksnqo2gmdjiqfj6mic4.apps.googleusercontent.com`. The secret is stored in Supabase only.
- Redirect URI registered: `https://pnbdytimkrqkbeasaduj.supabase.co/auth/v1/callback`
- Supabase Google provider: **Enabled**
- **TODO:** In Supabase → Authentication → URL Configuration, set the Site URL to `http://localhost:5173` and add it (plus the production URL later) to Redirect URLs.

```ts
await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
```

## Data model — core idea
**Every money event is a transaction with payers and splits.** Each person's net on a transaction = paid − share.

| Case | `transactions.type` | Payers | Splits |
|---|---|---|---|
| Personal expense | `expense` (group_id NULL) | me + my account | me, 100% |
| Income | `income` (group_id NULL) | none (uses `transactions.account_id`) | none |
| Shared flat expense | `group_expense` (group_id required) | one or more people | each member's share |
| Lend to flatmate | `loan` | me (lender) + my account | flatmate |
| Borrow from flatmate | `loan` | flatmate | me |

Settlements are a separate table, so they never appear in spending reports.

### Tables
`profiles` (1:1 with auth.users, auto-created on signup; has `upi_id`, `preferred_upi_app`), `accounts` (private per user), `categories` (`user_id` NULL = system), `groups`, `group_members`, `recurring_rules` (`template` jsonb = a save_transaction payload), `transactions` (soft delete via `deleted_at`), `transaction_payers`, `transaction_splits` (`split_value` = what was typed, `share_amount` = resolved paise), `settlements`.

### Views (security_invoker, so RLS applies)
- `account_balances`: opening + income − paid from account − settlements sent + settlements received
- `member_balances`: `(group_id, user_id, net)`. net > 0 means others owe this person. group_id NULL = loans outside a group. With two people, my `net` is the "flatmate owes me / I owe" number.
- `spending_by_category`: each user's share, by month and category, with an `is_shared` flag

### RPC functions (call with `supabase.rpc`)
- `save_transaction(p jsonb) → uuid`: **the only way to create or edit expenses, income and loans.** Writes the transaction, payers and splits in one transaction. Rejects totals that don't match, participants outside the group, and choosing an account for another user. Pass `id` to edit. Keeps the other user's chosen account when they edit a shared bill.
- `add_group_member(gid uuid, member_email text)`: the flatmate must have signed in once first
- `run_due_recurring(p_today date) → int`: call on app open with the local date. It is idempotent (SKIP LOCKED + unique `(recurring_rule_id, txn_date)`) and runs only the caller's own rules (migration 0003).

Payload example (₹1,200 groceries, I paid by card, split equally):
```json
{
  "type": "group_expense", "group_id": "<flat>", "description": "Groceries",
  "total_amount": 120000, "category_id": "<id>", "txn_date": "2026-12-13", "split_method": "equal",
  "payers": [{ "user_id": "<me>", "account_id": "<my card>", "amount_paid": 120000 }],
  "splits": [{ "user_id": "<me>", "split_value": 1, "share_amount": 60000 },
             { "user_id": "<mate>", "split_value": 1, "share_amount": 60000 }]
}
```

Settlements and accounts/categories/groups use normal table inserts and updates (RLS protects them). Groups: inserting a group automatically adds the creator as a member.

## Rules to follow in code
1. **Money is integer paise (bigint).** ₹1 = 100. Never use floats. Format only at display time.
2. **The client resolves splits.** Compute `share_amount` per person; for equal splits, give the leftover paise to the payer (or the first person) so the shares sum exactly to the total. The server re-checks the totals.
3. **Never hard-delete transactions or settlements.** Set `deleted_at`. There is no DELETE policy on transactions.
4. **Accounts are private.** A user only ever sets `account_id` on their own payer rows. When showing a flatmate's payment, show "Rahul paid ₹X" with no account.
5. **Balances are always calculated by the views.** Never store them.
6. **Personal vs shared spending:** category reports use `transaction_splits.share_amount` (your share), while account balances use `amount_paid` (what left your account).
7. **Monthly recurring rules:** start them on the 1st of the month (a rule that starts on the 31st drifts to the 28th after February).

## UPI "Settle up" (decided approach)
- A web page can't detect installed UPI apps and gets no payment result back.
- Flow: remembered app (`profiles.preferred_upi_app`) → open it directly with an Android intent URL (with `S.browser_fallback_url` back to the settle page) → otherwise the generic `upi://pay?...` system chooser → otherwise a QR code of the same link plus a "copy UPI ID" button. On iOS, show the QR code and UPI ID first.
- Link format: `upi://pay?pa=<upi_id>&pn=<name>&am=<rupees.2dp>&cu=INR&tn=<note>&tr=<settlement id>`
- Android packages: GPay `com.google.android.apps.nbu.paisa.user`, PhonePe `com.phonepe.app`, Paytm `net.one97.paytm`, BHIM `in.org.npci.upiapp`
- Only open the link from a user tap. After returning, ask "Did the payment go through?" and record the settlement only after that confirmation. UPI apps sometimes block prefilled P2P links, so always offer the QR code and UPI ID as a backup.

## Build order (next steps)
Summary only. The detailed checklist and status live in [docs/PLAN.md](docs/PLAN.md).

1. Scaffold Vite + React + TS + PWA; Supabase client; Google login; auth guard
2. Accounts and categories screens
3. Personal expense and income entry, plus the transaction list (via `save_transaction`)
4. Flat group setup (`add_group_member`) and the shared expense form (multiple payers, equal/exact split)
5. Balance card (`member_balances`), loans, settle-up with UPI link and QR code
6. Recurring rules UI plus `run_due_recurring()` on app open
7. Reports (`spending_by_category`), filters, CSV export

## Later growth ideas (not now)
Placeholder friends and invite links → multiple groups and roles → debt simplification → push notifications → offline sync → receipts and OCR → natural-language / Hinglish expense entry (possibly via local Ollama) → trip mode with multiple currencies → Play Store listing via Capacitor/TWA.
