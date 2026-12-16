# Decision Log

Short records of choices that are not obvious from the code. Newest at the bottom. Add an entry whenever you pick between real alternatives, change a convention, or work around a schema issue.

Format: `## D<n>: <title> (<date>)`, then **Decision**, **Why**, and optionally **Alternatives** and **Revisit when**.

---

## D1: Supabase with no custom server (2026-12-13)
**Decision:** Postgres + Auth + RLS on Supabase; business rules in SQL functions (`save_transaction`, `run_due_recurring`) and RLS policies.
**Why:** Two users, free plan, no server to run. RLS gives per-user security without a backend.
**Revisit when:** a feature needs secrets or third-party calls (push notifications, OCR): use Supabase Edge Functions.

## D2: Money as integer paise (2026-12-13)
**Decision:** `bigint` paise in the DB, `number` paise in TS, formatting only at display.
**Why:** No float rounding errors; exact split totals.

## D3: Every money event is a transaction with payers and splits (2026-12-13)
**Decision:** One `transactions` table with `type`; per-person net = paid − share. Settlements are a separate table.
**Why:** One model covers personal, shared and loans, and grows into Splitwise-style groups without reshaping data. Settlements stay out of spending reports.

## D4: Frontend libraries (2026-12-13)
**Decision:** Tailwind CSS v4, TanStack Query v5, React Router (replaced in D16), Vitest. No form library and no component library for the MVP.
**Why:** Small app; the forms are custom (payers and splits) and gain little from a form library. TanStack Query handles caching and invalidation after RPC writes.
**Alternatives:** shadcn/ui (adopted in D13), React Hook Form.

## D5: Google sign-in only, Testing mode (2026-12-13)
**Decision:** Supabase Google provider; the Google Auth Platform app stays in Testing mode with both users as test users.
**Why:** No verification needed for two users.
**Revisit when:** more than ~100 users or a public launch.

## D6: UPI settle-up flow (2026-12-13)
**Decision:** preferred app intent → `upi://pay` chooser → QR + copy UPI ID; iOS shows QR first. Record the settlement only after the user confirms.
**Why:** A web page can't detect installed apps or read the payment result.

## D7: Online-only PWA for the MVP (2026-12-13)
**Decision:** The service worker caches only the app shell. No offline writes.
**Why:** Offline sync with conflict handling is a large feature; it is on the later list.

## D8: Loans carry the flat `group_id` (2026-12-13)
**Decision:** Lend/borrow between the two flatmates uses `group_id = <flat>`, so the home balance card shows one net number. Settlements for them use the same `group_id`.
**Why:** With NULL, loans form a separate `member_balances` row, and a settlement recorded against the flat would not cancel them.
**Revisit when:** loans with people outside any group are supported.

## D9: Hand-written DB types until the Supabase CLI is logged in (2026-12-13) — resolved
**Decision:** `src/lib/database.types.ts` is written by hand from `0001_init.sql`, in the CLI's generated shape. `Relationships` are empty.
**Why:** `supabase gen types --project-id` needs `pnpm exec supabase login` (a personal access token), which was not set up yet.
**Revisit when:** the CLI is logged in. Run `pnpm gen:types` and delete this workaround. Needed before using embedded selects such as `*, categories(name)`.
**Resolved (2026-12-13):** types are now generated. The hand-written file had wrongly listed `opening_balance` on `account_balances`.

## D10: PKCE OAuth flow (2026-12-13)
**Decision:** The Supabase client uses `flowType: 'pkce'`. Google redirects back to `/?code=...`, and supabase-js exchanges the code on load (`detectSessionInUrl`).
**Why:** Tokens never appear in the URL fragment; it is the recommended browser flow.

## D11: Tooling from the current Vite template (2026-12-13)
**Decision:** Vite 8, TypeScript 7, oxlint (not ESLint), Vitest 5 configured inside `vite.config.ts`, React Router 7 via `react-router-dom` with `createBrowserRouter` (replaced by TanStack Router in D16).
**Why:** Template defaults; nothing to gain from swapping them.

## D12: pnpm as the only package manager (2026-12-13)
**Decision:** pnpm 12, pinned with `"packageManager": "pnpm@12.18.0"`. `devEngines.packageManager` makes npm refuse to install (`EBADDEVENGINES`). `package-lock.json` was removed; `pnpm-lock.yaml` is the lockfile. `pnpm-workspace.yaml` holds pnpm settings (e.g. `minimumReleaseAgeExclude`).
**Why:** User preference; one lockfile avoids drift between the two.

## D13: shadcn/ui as the component library (2026-12-13)
**Decision:** shadcn/ui CLI 4.x, Radix base (`radix-nova` preset: lucide icons, Geist font), neutral base color with a teal `--primary`. Adds `@/` path alias (tsconfig + Vite). Uses the `cn` package (shadcn's replacement for clsx + tailwind-merge). oxlint's `only-export-components` rule is off for `src/components/ui/**` (generated files export variants).
**Why:** User choice. Accessible Radix primitives, code lives in the repo, matches Tailwind v4. Supersedes the "no component library" part of D4.
**Alternatives:** Base UI base (`-b base`): newer, fewer examples.

## D14: Explicit least-privilege GRANTs (2026-12-13)
**Decision:** Grant table, view and function privileges to `authenticated` only, per table, in migrations (`0002_grants.sql`). No `DELETE` where the app soft-deletes or archives; `anon` gets nothing; RPC `EXECUTE` revoked from `public`/`anon`.
**Why:** The project does not auto-expose new tables to the Data API, so `0001` left every table at `42501`. Explicit grants are a second layer behind RLS.

## D15: Dark theme with next-themes (2026-12-13)
**Decision:** `next-themes` (`attribute="class"`, default `system`, localStorage key `theme`) instead of the hand-written Vite provider from the shadcn docs. An inline script in `index.html` sets the `dark` class before first paint, and the `theme-color` meta follows the resolved theme (teal in light, `#0a0a0a` in dark).
**Why:** The shadcn `sonner` Toaster already reads `useTheme()` from next-themes, so one provider serves both. System mode follows the phone setting.

## D16: TanStack Router instead of React Router (2026-12-13)
**Decision:** `@tanstack/react-router` with file-based routes (`@tanstack/router-plugin/vite`, `autoCodeSplitting`). Router context carries `queryClient` and `auth`; the `_app` pathless layout guards with `beforeLoad`. `routeTree.gen.ts` is committed. Build order is `vite build && tsc -b` so the route tree is regenerated before the type check.
**Why:** Type-checked links and params, validated URL search params for the Phase 7 filters, and loaders that fit TanStack Query. Switched while there were only 8 routes.
**Alternatives:** React Router 7 (more mature; full type safety only in framework mode).

## D17: Mobile-first sizing built into the component library (2026-12-13)
**Decision:** Edit the generated shadcn components so their defaults are phone-sized: 44px buttons/inputs/selects/toggles/tabs, 16px input and select text, roomier select items, drawers capped at `max-w-md`/90dvh with a safe-area footer. Shell: phone-width column, bottom tab bar with a raised center Add button, safe-area padding. Global: `touch-action: manipulation`, no overscroll bounce, `interactive-widget=resizes-content`, portrait manifest.
**Why:** The app is used on phones. shadcn defaults (32px controls, 14px text) are desktop density; fixing them once in `components/ui` beats per-screen overrides. Verified with headless Chrome screenshots at 360×740 and 390×844, light and dark.
**Trade-off:** Re-adding a shadcn component with `--overwrite` resets these sizes; re-apply them (diff the file).

## D18: Screens follow the shadcn skill rules (2026-12-13)
**Decision:** Audited every screen against the shadcn skill rules and moved custom markup to components: `Alert` (`ErrorAlert`) for load/sign-in errors, `Collapsible` for the archived list, `ToggleGroup` for the color picker, `Avatar` for category icons, `InputGroup` addon for the category preview, `Field`/`FieldContent` switch rows, `SelectGroup`, `Card` composition on login, `Item` for the profile row, `Empty` for not-found, `Button` for the center Add. Icons inside components lost their size classes and use `data-icon`.
Also edited `components/ui/item.tsx` for phone list rows: `ItemMedia` is vertically centered, `variant="icon"` is a 40px muted tile with a 20px icon, and trailing icons in `ItemActions` are 20px and muted. The center Add button sizes its icon explicitly (`size-7`), the one allowed exception to the no-icon-size rule.
**Why:** User asked that all UI be shadcn-conformant. Consistent composition keeps theming (incl. dark mode) and accessibility handled by the components.

## D19: Shared expense form shape (2026-12-13)
**Decision:** "Paid by" is a toggle (each member, or "Multiple"). One payer pays the full total, so the common case needs no amounts. "Multiple" shows an amount per member, and I can add rows for more of my own accounts. Split is "Equally" (checkbox per member, live share preview) or "Exact amounts". Save stays disabled until payers and shares both add up to the total, with a live "₹X left" line under each. Bills saved as percent/shares (not made by this app) open as exact amounts. The Add page has one Expense / Shared / Income switch, kept in the URL (`/add?type=shared`).
**Why:** Most flat bills have one payer and an equal split; the form should be two taps for that and still cover the multi-payer case the schema supports.

## D20: Loans, settle-up and balance details (2026-12-13)
**Decision:**
- Loans are a fourth mode on the Add page (Expense / Shared / Income / Loan). The list shows them as "You lent Rahul ₹500" with a muted, unsigned amount, and they don't count in day totals (they are not spending).
- The home card sums my `member_balances` rows (flat + `group_id` NULL) and names the one flatmate.
- Settle-up (`/settle`): I owe → amount (editable for part payments) + "Paid from" account, then on Android "Pay with <preferred app>" (intent URL), "Choose another UPI app" (`upi://pay`) and a QR fallback; on iOS/desktop the QR code and UPI ID first. Tapping any of them opens "Did the payment go through?"; only "Yes" inserts the settlement, using the pre-generated id that was sent as the UPI `tr`.
- They owe me → my own "pay me" QR (no amount, so they type it) and "Record a payment".
- "Record a payment" covers cash, bank transfer, other and UPI done elsewhere. My account is required when I paid (it left my account) and optional when I received.
- Payments are listed on `/settle`; tapping one offers a soft delete.
**Why:** Matches the CLAUDE.md UPI flow, keeps account balances right, and keeps loans and settlements out of spending.

## D21: Recurring rules (2026-12-13)
**Decision:**
- Migration 0003 replaces `run_due_recurring()` with `run_due_recurring(p_today date)`: only the creator's rules run, each rule runs in its own sub-transaction (a failure is skipped and retried next time), the date comes from the app (IST) clamped to server date + 1, and occurrence k is `start_on + k * interval` so the 31st doesn't drift to the 28th.
- The rule editor reuses the Expense / Shared / Income forms in "template mode" (no date field, no delete, payload handed back instead of saved). The rule name is the transaction description.
- A new rule starts at `start_on`, so a past start date backfills on save. Editing the schedule restarts it from today (no backfill of the new schedule). Resuming a paused rule also restarts from today, skipping dates missed while paused. Template-only edits apply to future runs.
- Monthly rules default to the 1st (today if it is the 1st, else next month's 1st).
- The rules list shows only my rules; the flatmate edits their own.
- Deleting a rule is a hard delete (it is configuration, not money); past transactions keep their data (`recurring_rule_id` becomes NULL). Deleted occurrences are not recreated.
- The app calls the RPC once per app open per user and toasts when it added something.
**Why:** Fixes the known flatmate failure, avoids surprise backfills after edits, and keeps one form per transaction type.

## D22: Reports without a chart library; filters in the URL; CSV shape (2026-12-13)
**Decision:**
- No chart library. The report's job is comparing a handful of category amounts for one month, so it is a hero total plus ranked horizontal bars (largest first, one hue = `primary`, scaled to the largest, figure and share printed on each row). Plain HTML/Tailwind; works in dark mode via theme tokens; the printed figures double as the table view. Recharts (via shadcn `chart`) is the choice if a trend chart is added later.
- Month and scope live in the Reports URL (`?month=2026-11&scope=shared`). A category row links to Activity with the same month, category and type, so the totals can be checked against the list.
- Activity filters (from, to, type, account, category, search `q`) live in the URL and are applied in the database query. The account filter uses a second, filtered embed of `transaction_payers` (`by_account`) with `or(account_id.eq.X, by_account.not.is.null)`, so income into the account and expenses paid from it both match without fetching id lists.
- CSV: UTF-8 with BOM, CRLF, RFC 4180 quoting, amounts as plain rupees with 2 decimals, formula-like text prefixed with `'`. Transactions are written from my side (I paid, my share, net, my account, who paid); other people's accounts are never written (rule 4). The export sits on the Reports page.
**Why:** Smallest bundle and the clearest form on a phone; URL state makes filters shareable and back-button friendly.


## D23: Host on GitHub Pages (2026-12-15)
**Decision:** `.github/workflows/deploy.yml` lints, tests, builds and deploys `main` to `https://deepanwar.github.io/expense-tracker-pwa-new/`. The workflow sets `BASE_PATH`, which drives Vite's `base`, the router `basepath`, the manifest `start_url`/`scope` and the OAuth `redirectTo`; local dev stays at `/`. `index.html` is copied to `404.html` so deep links open the app. The Supabase URL and anon key come from repository variables (they are public in the bundle anyway; RLS protects the data).
**Why:** User chose GitHub Pages over Vercel/Netlify.
**Trade-off:** Deep links return HTTP 404 on the first visit (the app still loads; afterwards the service worker serves them). New static asset URLs in JSX must use `import.meta.env.BASE_URL`, not a leading `/`. Pages needs a public repo or a paid GitHub plan.

## D24: Make a personal expense shared (2026-12-16)
**Decision:** Editing my own personal expense offers "Make this a shared expense". It opens the shared form with the values as typed (equal split, I paid), warns that the flatmate will see the details, and saves through `save_transaction` with the same `id`, so the bill keeps its history and is never counted twice. Nothing is written until Save. Income can't be converted, and there is no shared → personal button.
**Why:** Old entries are often added as personal first; deleting and retyping them is tedious. The RPC already supports changing the type, so no migration was needed.

## D25: Multiple groups (2026-12-16)
**Decision:**
- Any number of groups. `/groups` lists them, `/groups/$id` shows the summary (my balance, total spent, my share), everyone's balance, "Who pays whom", and transactions mixed with payments. `/groups/$id/settings` has members, rename and archive.
- "Who pays whom" is the fewest payments that clear the group's balances (`balances/simplify.ts`): an exact search up to 12 people with a balance, biggest-to-biggest above that. It is a suggestion worked out from `member_balances`, never stored. The trade-off is that someone may pay a person they never shared a bill with; the page says so.
- Balances stay separate per group. Home shows the overall total and one row per group. Settling is always one person in one group (`/settle?group=&person=`).
- Groups are archived, never deleted. Archiving blocks new bills and pauses the group's recurring rules; settling up still works, and reactivating does not resume the rules.
- `?group=` on `/add` and `/transactions/$id` picks the group and returns there after saving.
- Migration 0004 makes `save_transaction` the only write path (SECURITY DEFINER with all checks inside, direct table writes revoked), and limits recurring rule edits to their creator and settlements to people in the group.
**Why:** The user wants trips and other groups next to the flat. Trusting every member with direct row writes was only fine for two people.
- The Group field is always shown, even with one group, and lists every active group with its people (names can repeat). A group with only me can be picked, but Save stays off until someone joins. The first version hid both cases, and bills went to another group unnoticed.
**Not included:** removing members, leaving a group, roles, invite links. A new member must be a Google test user and have signed in once.
**Replaces:** the single-flat parts of D8, D19 and D20.
