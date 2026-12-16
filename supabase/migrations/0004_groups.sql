-- =====================================================================
-- 0004: Multiple groups, and write rules that hold with more than two people.
--
-- 1. groups.archived_at: finished groups are archived, never deleted.
--    Archiving pauses the group's recurring rules.
-- 2. group_spending view: total spent per group and each member's share.
-- 3. save_transaction() is now the ONLY way to write transactions, payers
--    and splits. Before, anyone who could see a bill could change its payer
--    and split rows directly and skip the total checks (DATABASE.md known
--    issue 2). It becomes SECURITY DEFINER with every rule checked inside,
--    and the direct table privileges are revoked. It also checks that an
--    income account is the caller's own (known issue 3) and gives a clear
--    error for deleted transactions (known issue 4).
-- 4. Recurring rules: only the creator can change one. Its template runs as
--    the creator, so nobody else may edit it.
-- 5. Settlements: the other person must be in the same group, and a saved
--    settlement can only be soft-deleted, not rewritten.
-- 6. Groups: members can rename and archive, nothing else.
--
-- The previous app version keeps working after this migration.
-- =====================================================================

-- 1. Archiving ---------------------------------------------------------
alter table public.groups add column archived_at timestamptz;

create function public.pause_rules_of_archived_group()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update recurring_rules set is_active = false where group_id = new.id and is_active;
  return new;
end $$;
revoke execute on function public.pause_rules_of_archived_group() from public, anon, authenticated;

create trigger trg_group_archived after update of archived_at on public.groups
  for each row when (old.archived_at is null and new.archived_at is not null)
  execute function public.pause_rules_of_archived_group();

-- 2. Spend per group ---------------------------------------------------
create view public.group_spending with (security_invoker = true) as
select t.group_id, ts.user_id, sum(ts.share_amount)::bigint as spent
  from public.transaction_splits ts
  join public.transactions t on t.id = ts.transaction_id
 where t.deleted_at is null and t.type = 'group_expense'
 group by t.group_id, ts.user_id;

grant select on public.group_spending to authenticated;

-- 3. One write path for transactions ------------------------------------
create or replace function public.save_transaction(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me      uuid := auth.uid();
  v_id      uuid := coalesce(nullif(p->>'id', '')::uuid, gen_random_uuid());
  v_type    txn_type := (p->>'type')::txn_type;
  v_total   bigint := (p->>'total_amount')::bigint;
  v_group   uuid := nullif(p->>'group_id', '')::uuid;
  v_account uuid := nullif(p->>'account_id', '')::uuid;
  v_rule    uuid := nullif(p->>'recurring_rule_id', '')::uuid;
  v_payers  jsonb := coalesce(nullif(p->'payers', 'null'::jsonb), '[]'::jsonb);
  v_splits  jsonb := coalesce(nullif(p->'splits', 'null'::jsonb), '[]'::jsonb);
  v_old     transactions%rowtype;
  v_exists  boolean;
  v_paid    bigint;
  v_owed    bigint;
begin
  -- This function bypasses RLS, so every access rule is checked here.
  if v_me is null then raise exception 'Not signed in'; end if;
  if v_type is null then raise exception 'Transaction type is required'; end if;

  select * into v_old from transactions where id = v_id for update;
  v_exists := found;

  if v_exists then
    if not can_see_transaction(v_id) or (v_old.group_id is not null and not is_group_member(v_old.group_id)) then
      raise exception 'You can''t edit this transaction';
    end if;
    if v_old.deleted_at is not null then
      raise exception 'This transaction was deleted';
    end if;
  end if;

  if v_group is not null then
    if not is_group_member(v_group) then raise exception 'Not a member of this group'; end if;
    -- Old bills in an archived group can still be corrected; new ones can't be added.
    if v_group is distinct from v_old.group_id
       and exists (select 1 from groups where id = v_group and archived_at is not null) then
      raise exception 'This group is archived';
    end if;
  end if;

  if v_rule is not null and not exists (select 1 from recurring_rules where id = v_rule and created_by = v_me) then
    raise exception 'Not your recurring rule';
  end if;

  -- Expense and income belong to one person: the one who created them.
  if v_type in ('expense', 'income') then
    if v_exists and v_old.created_by <> v_me then
      raise exception 'Only the person who added this can make it personal';
    end if;
    if exists (select 1 from jsonb_array_elements(v_payers || v_splits) x
                where (x->>'user_id')::uuid is distinct from v_me) then
      raise exception 'A personal transaction can only include you';
    end if;
  end if;

  if v_type = 'income' then
    if not exists (select 1 from accounts where id = v_account and user_id = v_me) then
      raise exception 'You can only choose your own account';
    end if;
  else
    select coalesce(sum((x->>'amount_paid')::bigint), 0) into v_paid from jsonb_array_elements(v_payers) x;
    select coalesce(sum((x->>'share_amount')::bigint), 0) into v_owed from jsonb_array_elements(v_splits) x;
    if v_paid is distinct from v_total then
      raise exception 'Payers add up to %, expected %', v_paid, v_total;
    end if;
    if v_owed is distinct from v_total then
      raise exception 'Splits add up to %, expected %', v_owed, v_total;
    end if;

    -- everyone involved must be in the group, or share one with you when there is no group
    if exists (
      select 1 from jsonb_array_elements(v_payers || v_splits) x
      where (x->>'user_id')::uuid is distinct from v_me
        and not coalesce(
              case when v_group is not null
                   then exists (select 1 from group_members gm
                                 where gm.group_id = v_group and gm.user_id = (x->>'user_id')::uuid)
                   else shares_group((x->>'user_id')::uuid) end, false)
    ) then
      raise exception 'A participant is not in this group';
    end if;

    -- you can only pick an account for yourself (a trigger checks that it is yours)
    if exists (select 1 from jsonb_array_elements(v_payers) x
               where nullif(x->>'account_id', '') is not null
                 and (x->>'user_id')::uuid <> v_me) then
      raise exception 'You can only choose your own account';
    end if;
  end if;

  if v_exists then
    update transactions set
      type         = v_type,
      group_id     = v_group,
      description  = p->>'description',
      total_amount = v_total,
      category_id  = nullif(p->>'category_id', '')::uuid,
      account_id   = v_account,
      txn_date     = coalesce((p->>'txn_date')::date, txn_date),
      split_method = nullif(p->>'split_method', '')::split_method,
      notes        = p->>'notes',
      updated_by   = v_me
    where id = v_id;
  else
    insert into transactions (id, type, group_id, description, total_amount, category_id,
                              account_id, txn_date, split_method, notes, recurring_rule_id,
                              created_by, updated_by)
    values (v_id, v_type, v_group, p->>'description', v_total,
            nullif(p->>'category_id', '')::uuid, v_account,
            coalesce((p->>'txn_date')::date, current_date),
            nullif(p->>'split_method', '')::split_method,
            p->>'notes', v_rule, v_me, v_me);
  end if;

  delete from transaction_splits where transaction_id = v_id;

  if v_type = 'income' then
    delete from transaction_payers where transaction_id = v_id;
  else
    -- Re-create payers. Someone else editing the bill can't see your accounts,
    -- so keep the account you had chosen for your own payer row.
    with old as (
      delete from transaction_payers where transaction_id = v_id
      returning user_id, account_id
    )
    insert into transaction_payers (transaction_id, user_id, account_id, amount_paid)
    select v_id, x.user_id,
           coalesce(x.account_id,
                    case when x.user_id <> v_me
                         then (select o.account_id from old o
                                where o.user_id = x.user_id and o.account_id is not null limit 1)
                    end),
           x.amount_paid
      from jsonb_to_recordset(v_payers) as x(user_id uuid, account_id uuid, amount_paid bigint);

    insert into transaction_splits (transaction_id, user_id, split_value, share_amount)
    select v_id, x.user_id, x.split_value, x.share_amount
      from jsonb_to_recordset(v_splits) as x(user_id uuid, split_value numeric, share_amount bigint);
  end if;

  return v_id;
end $$;

grant execute on function public.save_transaction(jsonb) to authenticated;
revoke execute on function public.save_transaction(jsonb) from public, anon;

drop policy payers_all on public.transaction_payers;
create policy payers_select on public.transaction_payers for select to authenticated
  using (public.can_see_transaction(transaction_id));
drop policy splits_all on public.transaction_splits;
create policy splits_select on public.transaction_splits for select to authenticated
  using (public.can_see_transaction(transaction_id));
drop policy txn_insert on public.transactions;

revoke insert, update, delete on public.transaction_payers from authenticated;
revoke insert, update, delete on public.transaction_splits from authenticated;
revoke insert, update on public.transactions from authenticated;
grant update (deleted_at) on public.transactions to authenticated;  -- soft delete

-- 4. Recurring rules: members can see a group's rules, only the creator writes
drop policy recurring_all on public.recurring_rules;
create policy recurring_select on public.recurring_rules for select to authenticated
  using (created_by = auth.uid() or (group_id is not null and public.is_group_member(group_id)));
create policy recurring_insert on public.recurring_rules for insert to authenticated
  with check (created_by = auth.uid() and (group_id is null or public.is_group_member(group_id)));
create policy recurring_update on public.recurring_rules for update to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid() and (group_id is null or public.is_group_member(group_id)));
create policy recurring_delete on public.recurring_rules for delete to authenticated
  using (created_by = auth.uid());

-- 5. Settlements --------------------------------------------------------
create function public.can_settle_with(gid uuid, other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case when gid is null then shares_group(other)
              else is_group_member(gid)
                   and exists (select 1 from group_members where group_id = gid and user_id = other)
         end;
$$;
grant execute on function public.can_settle_with(uuid, uuid) to authenticated;
revoke execute on function public.can_settle_with(uuid, uuid) from public, anon;

drop policy settlements_insert on public.settlements;
create policy settlements_insert on public.settlements for insert to authenticated
  with check (created_by = auth.uid()
              and auth.uid() in (from_user_id, to_user_id)
              and public.can_settle_with(group_id, case when from_user_id = auth.uid() then to_user_id else from_user_id end)
              and (from_account_id is null or from_user_id = auth.uid())
              and (to_account_id is null or to_user_id = auth.uid()));

revoke update on public.settlements from authenticated;
grant update (deleted_at) on public.settlements to authenticated;  -- soft delete

-- 6. Groups --------------------------------------------------------------
revoke update on public.groups from authenticated;
grant update (name, archived_at) on public.groups to authenticated;
