-- =====================================================================
-- 0002: Table and function privileges for the `authenticated` role.
--
-- 0001 created the tables and RLS policies but no GRANTs. This project
-- does not auto-grant new public tables to the API roles, so every request
-- failed with 42501 "permission denied for table ...". RLS policies only
-- filter rows; the role must also hold the table privilege.
--
-- Least privilege: only what the app uses. `anon` gets nothing (every
-- screen requires sign-in). No DELETE on tables that use soft delete or
-- archiving. Idempotent: safe to run more than once.
-- =====================================================================

grant usage on schema public to authenticated;

-- Tables --------------------------------------------------------------
grant select, update                 on public.profiles           to authenticated;
grant select, insert, update         on public.accounts           to authenticated;  -- archive, never delete
grant select, insert, update         on public.categories         to authenticated;  -- archive, never delete
grant select, insert, update         on public.groups             to authenticated;
grant select, delete                 on public.group_members      to authenticated;  -- adding goes through add_group_member()
grant select, insert, update, delete on public.recurring_rules    to authenticated;
grant select, insert, update         on public.transactions       to authenticated;  -- soft delete via deleted_at
-- save_transaction() is security invoker and replaces payer/split rows
-- (delete + insert) on every save, so it needs DELETE here.
grant select, insert, update, delete on public.transaction_payers to authenticated;
grant select, insert, update, delete on public.transaction_splits to authenticated;
grant select, insert, update         on public.settlements        to authenticated;  -- soft delete via deleted_at

-- Views (security_invoker, so the table grants and RLS above still apply)
grant select on public.account_balances     to authenticated;
grant select on public.member_balances      to authenticated;
grant select on public.spending_by_category to authenticated;

-- Functions -----------------------------------------------------------
-- RPCs called by the app
grant execute on function public.save_transaction(jsonb)         to authenticated;
grant execute on function public.add_group_member(uuid, text)    to authenticated;
grant execute on function public.run_due_recurring()             to authenticated;
-- Helpers called inside RLS policies (evaluated as the caller)
grant execute on function public.is_group_member(uuid)           to authenticated;
grant execute on function public.shares_group(uuid)              to authenticated;
grant execute on function public.can_see_transaction(uuid)       to authenticated;

-- Keep the RPCs away from signed-out callers. Functions get EXECUTE for
-- PUBLIC by default; the explicit grants above keep `authenticated` working.
revoke execute on function public.save_transaction(jsonb)      from public, anon;
revoke execute on function public.add_group_member(uuid, text) from public, anon;
revoke execute on function public.run_due_recurring()          from public, anon;
