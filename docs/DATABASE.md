# Database Reference

A working reference for the applied schema ([supabase/migrations/0001_init.sql](../supabase/migrations/0001_init.sql)). The overview of the data model is in [../CLAUDE.md](../CLAUDE.md#data-model--core-idea); this file covers exact shapes, write paths and pitfalls.

## Enums

| Enum | Values |
|---|---|
| `account_type` | `cash`, `bank`, `credit_card`, `wallet`, `other` |
| `category_kind` | `expense`, `income` |
| `txn_type` | `expense`, `income`, `group_expense`, `loan` |
| `split_method` | `equal`, `exact`, `percent`, `shares` |
| `settlement_method` | `cash`, `upi`, `bank_transfer`, `other` |
| `recurrence_freq` | `daily`, `weekly`, `monthly`, `yearly` |

## Table constraints worth knowing

- `transactions.total_amount > 0`; `amount_paid > 0`; `share_amount >= 0`; `settlements.amount > 0`.
- `group_expense` requires `group_id`. `expense` and `income` must have `group_id` NULL. `loan` may have either.
- `account_id` on `transactions` is set **if and only if** `type = 'income'`.
- `transaction_splits` is unique on `(transaction_id, user_id)`: one split row per person.
- `transactions` is unique on `(recurring_rule_id, txn_date)`.
- `accounts` is unique on `(user_id, name)`; categories are unique on `(owner, kind, lower(name))`.
- Triggers reject a payer or settlement account that does not belong to that person.

## Write paths

| What | How |
|---|---|
| Expense, income, group expense, loan (create or edit) | `rpc('save_transaction', { p })` |
| Delete a transaction | `from('transactions').update({ deleted_at })` |
| Settlement | `from('settlements').insert(...)`; delete with `deleted_at` |
| Accounts, categories | normal insert/update (archive with `is_archived`, don't delete) |
| Group | `insert` into `groups` (creator becomes a member automatically); only `name` and `archived_at` can be updated |
| Add member | `rpc('add_group_member', { gid, member_email })` |
| Recurring rule | normal insert/update on `recurring_rules`; set `next_run_on = start_on` |
| Generate due recurring | `rpc('run_due_recurring', { p_today: todayISO() })` on app open (only my own rules run) |
| Profile (UPI) | `from('profiles').update(...).eq('id', me)` |

## `save_transaction` payload

```ts
type SaveTransactionPayload = {
  id?: string;                 // pass to edit; omit to create
  type: 'expense' | 'income' | 'group_expense' | 'loan';
  group_id?: string | null;
  description: string;
  total_amount: number;        // paise
  category_id?: string | null;
  account_id?: string | null;  // income only
  txn_date?: string;           // YYYY-MM-DD, defaults to today
  split_method?: 'equal' | 'exact' | 'percent' | 'shares' | null;
  notes?: string | null;
  recurring_rule_id?: string;  // set by run_due_recurring only
  payers?: { user_id: string; account_id?: string | null; amount_paid: number }[];
  splits?: { user_id: string; split_value: number | null; share_amount: number }[];
};
```

Server checks (all non-income types): payers sum = total, splits sum = total, every participant is me or someone in the group (or someone I share any group with, when `group_id` is NULL), and `account_id` is only set on my own payer row.

### Payload per transaction type

**Personal expense** (₹250 lunch from my wallet):
```json
{ "type": "expense", "description": "Lunch", "total_amount": 25000, "category_id": "<food>",
  "txn_date": "2026-12-13", "split_method": "exact",
  "payers": [{ "user_id": "<me>", "account_id": "<wallet>", "amount_paid": 25000 }],
  "splits": [{ "user_id": "<me>", "split_value": null, "share_amount": 25000 }] }
```
A personal expense **must** include the 100% split row for me, or it fails the splits total check and is missing from reports.

**Income** (salary into bank): no payers or splits.
```json
{ "type": "income", "description": "Salary", "total_amount": 8000000,
  "category_id": "<salary>", "account_id": "<bank>", "txn_date": "2026-12-01" }
```

**Shared flat expense:** see the example in [../CLAUDE.md](../CLAUDE.md#rpc-functions-call-with-supabaserpc).

**Lend ₹500 to the flatmate** (I pay from my bank; the flatmate owes all of it):
```json
{ "type": "loan", "group_id": "<flat>", "description": "Loan to Rahul", "total_amount": 50000,
  "split_method": "exact",
  "payers": [{ "user_id": "<me>", "account_id": "<bank>", "amount_paid": 50000 }],
  "splits": [{ "user_id": "<mate>", "split_value": null, "share_amount": 50000 }] }
```

**Borrow ₹500 from the flatmate:** payer = flatmate (no account), split = me.

Loans between the flatmates carry the flat `group_id` (see D8 in [DECISIONS.md](DECISIONS.md)).

### Editing

- Pass `id`. Payers and splits are fully replaced on every save, so always send the complete lists.
- When the flatmate edits a shared bill, they cannot see my account; the server keeps my previous `account_id` on my payer row.
- `txn_date` is kept if omitted on edit.

## Views

| View | Columns | Use |
|---|---|---|
| `account_balances` | `account_id, user_id, name, type, is_archived, balance` (no `opening_balance`; read it from `accounts`) | Accounts screen, account pickers |
| `member_balances` | `group_id, user_id, net` | Home balance card. `net > 0`: others owe this user. Rows with `group_id` NULL are loans outside a group (and net-zero personal expenses). |
| `group_spending` | `group_id, user_id, spent` | Group page: total spent and each member's share (`group_expense` only). |
| `spending_by_category` | `user_id, month, category_id, is_shared, spent` | Reports. `spent` is the user's share. Filter by `user_id = me`. |

All views are `security_invoker`, so RLS applies. Always filter `member_balances` and `spending_by_category` by `user_id`; RLS lets you see the flatmate's rows too.

## Settlements

- `from_user_id` pays `to_user_id`. Set only your own side's account (`from_account_id` if you paid, `to_account_id` if you received); leave the other side NULL.
- `group_id` = the flat group for flat debts; NULL for loans outside a group. Match the `group_id` used by the debt, or the per-group nets in `member_balances` won't cancel.
- For UPI: `method = 'upi'`, `payment_app`, and optionally `external_ref` (UTR). Use the settlement id as the UPI `tr` parameter by generating the UUID client-side before opening the link.

## Visibility (RLS summary)

- Profiles: me, plus people who share a group with me.
- Accounts: only mine.
- Categories: system, mine, and my flatmate's.
- Transactions: ones I created, ones in my groups, and ones where I am a payer or split.
- Settlements: ones I am in, or in my groups.
- Recurring rules: mine, plus rules in my groups (read only; only the creator can change one).

## Privileges (GRANTs)

This project does **not** auto-grant new `public` tables to the API roles. RLS policies only filter rows; the `authenticated` role also needs the table privilege, or every call fails with `42501 permission denied for table ...`. [0002_grants.sql](../supabase/migrations/0002_grants.sql) grants least privilege: no `anon` access, no `DELETE` on soft-deleted or archived tables, and `EXECUTE` on the RPCs and the RLS helper functions.

**Every new table, view or function needs its GRANT in the same migration.**

## Known issues

Fix these with additive migrations at the phase noted. Record each fix in [DECISIONS.md](DECISIONS.md).

1. ~~**`run_due_recurring` breaks for the flatmate.**~~ Fixed in `0003_run_due_recurring_fix.sql`: it only runs the caller's own rules, skips a failing rule with a warning (retried next time), takes the caller's local date, and counts dates from `start_on` so monthly rules don't drift.
2. ~~**Payers/splits are directly writable.**~~ Fixed in `0004_groups.sql`: `save_transaction` is SECURITY DEFINER with its own checks and is the only way to write transactions, payers and splits. Before: `payers_all` and `splits_all` allow insert/update/delete for anyone who can see the transaction, which bypasses the `save_transaction` total checks. Fine for two trusted users. Later: make them select-only and keep all writes in the RPC (it is `security invoker`, so it would need `security definer` with explicit checks).
3. ~~**Income `account_id` ownership is not checked.**~~ Fixed in `0004_groups.sql` (checked in `save_transaction`). Before: The payer trigger covers payer rows, but nothing checks that `transactions.account_id` belongs to the creator. Low risk (account IDs of others are not visible). Add a trigger alongside fix 2.
4. **Editing a soft-deleted transaction id** fails with "This transaction was deleted" since `0004_groups.sql`; before, with a primary-key error, because the update skips deleted rows and the insert reuses the id. The UI must not offer edit on deleted rows.
5. **`add_group_member` needs the flatmate to have signed in once.** Show that error message in the UI.
6. **Borrowed money doesn't reach my account balance.** A borrow is a `loan` whose payer is the flatmate, and there is no field for the account the money arrived in, so `account_balances` doesn't go up. The flatmate's account goes down only if they record the loan as lent. Fix later with an optional receiving account (e.g. `transactions.account_id` on loans, counted by `account_balances`) in an additive migration.
