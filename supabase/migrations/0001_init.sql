-- =====================================================================
--  Expense Manager (personal + flatmate) - Supabase Postgres schema
--  Money is stored as BIGINT in paise (₹1 = 100). Never use floats.
--  Run this once in the Supabase SQL editor.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. ENUMS
-- ---------------------------------------------------------------------
create type public.account_type      as enum ('cash', 'bank', 'credit_card', 'wallet', 'other');
create type public.category_kind     as enum ('expense', 'income');
create type public.txn_type          as enum ('expense', 'income', 'group_expense', 'loan');
create type public.split_method      as enum ('equal', 'exact', 'percent', 'shares');
create type public.settlement_method as enum ('cash', 'upi', 'bank_transfer', 'other');
create type public.recurrence_freq   as enum ('daily', 'weekly', 'monthly', 'yearly');

-- ---------------------------------------------------------------------
-- 2. TABLES
-- ---------------------------------------------------------------------

-- 2.1 Profiles (1:1 with auth.users, created automatically on signup)
create table public.profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  email            text unique,
  full_name        text not null default '',
  avatar_url       text,
  upi_id           text,                              -- e.g. rahul@okaxis
  preferred_upi_app text,                             -- gpay | phonepe | paytm | bhim
  default_currency char(3) not null default 'INR',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- 2.2 Accounts (private to each user)
create table public.accounts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  name            text not null,
  type            public.account_type not null,
  opening_balance bigint not null default 0,
  is_archived     boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, name)
);

-- 2.3 Categories (user_id NULL = system default, visible to everyone)
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles(id) on delete cascade,
  name        text not null,
  kind        public.category_kind not null default 'expense',
  parent_id   uuid references public.categories(id) on delete set null,
  icon        text,
  color       text,
  is_archived boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index categories_unique_name
  on public.categories (coalesce(user_id, '00000000-0000-0000-0000-000000000000'::uuid), kind, lower(name));

-- 2.4 Groups (your "Flat")
create table public.groups (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.5 Group members
create table public.group_members (
  group_id  uuid not null references public.groups(id) on delete cascade,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- 2.6 Recurring rules (rent, wifi, maid...). Defined before transactions
--     because transactions reference it.
create table public.recurring_rules (
  id             uuid primary key default gen_random_uuid(),
  created_by     uuid not null default auth.uid() references public.profiles(id),
  group_id       uuid references public.groups(id) on delete cascade,
  name           text not null,                       -- "Flat rent"
  template       jsonb not null,                      -- same shape as save_transaction() payload
  frequency      public.recurrence_freq not null default 'monthly',
  interval_count int not null default 1 check (interval_count > 0),
  start_on       date not null,
  end_on         date,
  next_run_on    date not null,
  last_run_on    date,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- 2.7 Transactions - every money event
--   expense       : personal spend      -> payer = you (+account), split = you 100%
--   income        : money received      -> account_id set, no payers/splits
--   group_expense : shared flat expense -> payers + splits, group_id required
--   loan          : lend / borrow       -> payer = lender, split = borrower
create table public.transactions (
  id                uuid primary key default gen_random_uuid(),
  type              public.txn_type not null,
  group_id          uuid references public.groups(id) on delete restrict,
  description       text not null,
  total_amount      bigint not null check (total_amount > 0),
  currency          char(3) not null default 'INR',
  category_id       uuid references public.categories(id) on delete set null,
  account_id        uuid references public.accounts(id) on delete restrict,  -- income only
  txn_date          date not null default current_date,
  split_method      public.split_method,
  notes             text,
  recurring_rule_id uuid references public.recurring_rules(id) on delete set null,
  created_by        uuid not null default auth.uid() references public.profiles(id),
  updated_by        uuid references public.profiles(id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,                       -- soft delete

  constraint group_expense_needs_group check (type <> 'group_expense' or group_id is not null),
  constraint personal_has_no_group     check (type not in ('expense', 'income') or group_id is null),
  constraint income_needs_account      check ((type = 'income') = (account_id is not null)),
  constraint recurring_once_per_day    unique (recurring_rule_id, txn_date)
);

-- 2.8 Who paid (supports multiple payers, and one person paying from two accounts)
create table public.transaction_payers (
  id             uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  user_id        uuid not null references public.profiles(id),
  account_id     uuid references public.accounts(id) on delete restrict,  -- only the payer's own account
  amount_paid    bigint not null check (amount_paid > 0)
);

-- 2.9 Who owes
create table public.transaction_splits (
  id             uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  user_id        uuid not null references public.profiles(id),
  split_value    numeric(12, 4),          -- what was entered: 1 (equal), 40 (%), 2 (shares), null (exact)
  share_amount   bigint not null check (share_amount >= 0),  -- resolved amount in paise
  unique (transaction_id, user_id)
);

-- 2.10 Settlements (paying back)
create table public.settlements (
  id              uuid primary key default gen_random_uuid(),
  group_id        uuid references public.groups(id) on delete restrict,
  from_user_id    uuid not null references public.profiles(id),
  to_user_id      uuid not null references public.profiles(id),
  amount          bigint not null check (amount > 0),
  currency        char(3) not null default 'INR',
  from_account_id uuid references public.accounts(id) on delete restrict,
  to_account_id   uuid references public.accounts(id) on delete restrict,
  method          public.settlement_method not null default 'upi',
  payment_app     text,                                -- gpay | phonepe | ...
  external_ref    text,                                -- UTR, optional
  settled_on      date not null default current_date,
  note            text,
  created_by      uuid not null default auth.uid() references public.profiles(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz,
  constraint different_people check (from_user_id <> to_user_id)
);

-- ---------------------------------------------------------------------
-- 3. INDEXES
-- ---------------------------------------------------------------------
create index on public.accounts (user_id);
create index on public.categories (user_id);
create index on public.group_members (user_id);
create index on public.transactions (group_id, txn_date desc) where deleted_at is null;
create index on public.transactions (created_by, txn_date desc) where deleted_at is null;
create index on public.transactions (account_id) where account_id is not null;
create index on public.transaction_payers (transaction_id);
create index on public.transaction_payers (user_id);
create index on public.transaction_payers (account_id) where account_id is not null;
create index on public.transaction_splits (user_id);
create index on public.settlements (group_id);
create index on public.settlements (from_user_id);
create index on public.settlements (to_user_id);
create index on public.recurring_rules (next_run_on) where is_active;

-- ---------------------------------------------------------------------
-- 4. HELPER FUNCTIONS (security definer avoids RLS recursion)
-- ---------------------------------------------------------------------
create or replace function public.is_group_member(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = gid and user_id = auth.uid());
$$;

create or replace function public.shares_group(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from group_members a
    join group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

create or replace function public.can_see_transaction(tid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from transactions t
    where t.id = tid and (
      t.created_by = auth.uid()
      or (t.group_id is not null and is_group_member(t.group_id))
      or exists (select 1 from transaction_payers p where p.transaction_id = t.id and p.user_id = auth.uid())
      or exists (select 1 from transaction_splits s where s.transaction_id = t.id and s.user_id = auth.uid())
    )
  );
$$;

-- ---------------------------------------------------------------------
-- 5. TRIGGERS
-- ---------------------------------------------------------------------

-- 5.1 updated_at
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','accounts','categories','groups','transactions','settlements','recurring_rules']
  loop
    execute format('create trigger trg_%1$s_updated_at before update on public.%1$s
                    for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- 5.2 Create a profile when someone signs up (Google gives name + avatar)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, avatar_url)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
          new.raw_user_meta_data->>'avatar_url');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- 5.3 Group creator automatically becomes a member
create or replace function public.add_creator_as_member()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into group_members (group_id, user_id) values (new.id, new.created_by);
  return new;
end $$;

create trigger trg_group_creator_member
  after insert on public.groups for each row execute function public.add_creator_as_member();

-- 5.4 An account can only be used by its owner
create or replace function public.check_payer_account()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.account_id is not null and not exists
     (select 1 from accounts where id = new.account_id and user_id = new.user_id) then
    raise exception 'Account does not belong to the payer';
  end if;
  return new;
end $$;

create trigger trg_payer_account before insert or update on public.transaction_payers
  for each row execute function public.check_payer_account();

create or replace function public.check_settlement_accounts()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.from_account_id is not null and not exists
     (select 1 from accounts where id = new.from_account_id and user_id = new.from_user_id) then
    raise exception 'from_account does not belong to the payer';
  end if;
  if new.to_account_id is not null and not exists
     (select 1 from accounts where id = new.to_account_id and user_id = new.to_user_id) then
    raise exception 'to_account does not belong to the receiver';
  end if;
  return new;
end $$;

create trigger trg_settlement_accounts before insert or update on public.settlements
  for each row execute function public.check_settlement_accounts();

-- ---------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.profiles           enable row level security;
alter table public.accounts           enable row level security;
alter table public.categories         enable row level security;
alter table public.groups             enable row level security;
alter table public.group_members      enable row level security;
alter table public.recurring_rules    enable row level security;
alter table public.transactions       enable row level security;
alter table public.transaction_payers enable row level security;
alter table public.transaction_splits enable row level security;
alter table public.settlements        enable row level security;

-- Profiles: see yourself + people you share a group with; edit only yourself
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_group(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Accounts: fully private
create policy accounts_all on public.accounts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Categories: system + yours + your flatmate's (so shared expenses show names)
create policy categories_select on public.categories for select to authenticated
  using (user_id is null or user_id = auth.uid() or public.shares_group(user_id));
create policy categories_write on public.categories for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Groups
create policy groups_select on public.groups for select to authenticated
  using (created_by = auth.uid() or public.is_group_member(id));
create policy groups_insert on public.groups for insert to authenticated
  with check (created_by = auth.uid());
create policy groups_update on public.groups for update to authenticated
  using (public.is_group_member(id));

-- Group members (adding people goes through add_group_member())
create policy members_select on public.group_members for select to authenticated
  using (public.is_group_member(group_id));
create policy members_delete_self on public.group_members for delete to authenticated
  using (user_id = auth.uid());

-- Recurring rules
create policy recurring_all on public.recurring_rules for all to authenticated
  using (created_by = auth.uid() or (group_id is not null and public.is_group_member(group_id)))
  with check (created_by = auth.uid() or (group_id is not null and public.is_group_member(group_id)));

-- Transactions
create policy txn_select on public.transactions for select to authenticated
  using (created_by = auth.uid()
         or (group_id is not null and public.is_group_member(group_id))
         or public.can_see_transaction(id));
create policy txn_insert on public.transactions for insert to authenticated
  with check (created_by = auth.uid() and (group_id is null or public.is_group_member(group_id)));
create policy txn_update on public.transactions for update to authenticated
  using (public.can_see_transaction(id))
  with check (group_id is null or public.is_group_member(group_id));
-- No DELETE policy: use soft delete (set deleted_at).

-- Payers / splits follow their transaction
create policy payers_all on public.transaction_payers for all to authenticated
  using (public.can_see_transaction(transaction_id))
  with check (public.can_see_transaction(transaction_id));
create policy splits_all on public.transaction_splits for all to authenticated
  using (public.can_see_transaction(transaction_id))
  with check (public.can_see_transaction(transaction_id));

-- Settlements
create policy settlements_select on public.settlements for select to authenticated
  using (auth.uid() in (from_user_id, to_user_id)
         or (group_id is not null and public.is_group_member(group_id)));
create policy settlements_insert on public.settlements for insert to authenticated
  with check (created_by = auth.uid()
              and auth.uid() in (from_user_id, to_user_id)
              and (group_id is null or public.is_group_member(group_id)));
create policy settlements_update on public.settlements for update to authenticated
  using (auth.uid() in (from_user_id, to_user_id));

-- ---------------------------------------------------------------------
-- 7. RPC FUNCTIONS (call from the app with supabase.rpc(...))
-- ---------------------------------------------------------------------

-- 7.1 Add your flatmate to a group by email (they must have signed up once)
create or replace function public.add_group_member(gid uuid, member_email text)
returns void language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  if not is_group_member(gid) then raise exception 'Not a member of this group'; end if;
  select id into v_user from profiles where lower(email) = lower(member_email);
  if v_user is null then raise exception 'No user with that email has signed up yet'; end if;
  insert into group_members (group_id, user_id) values (gid, v_user) on conflict do nothing;
end $$;

-- 7.2 Create or edit a transaction with its payers and splits in ONE database
--     transaction, so the totals can never be half-saved.
--
-- Payload example (group expense, ₹1200, you paid, split equally):
-- {
--   "type": "group_expense", "group_id": "...", "description": "Groceries",
--   "total_amount": 120000, "category_id": "...", "txn_date": "2026-12-13",
--   "split_method": "equal",
--   "payers": [ {"user_id": "<you>", "account_id": "<your card>", "amount_paid": 120000} ],
--   "splits": [ {"user_id": "<you>",      "split_value": 1, "share_amount": 60000},
--               {"user_id": "<flatmate>", "split_value": 1, "share_amount": 60000} ]
-- }
create or replace function public.save_transaction(p jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  v_id    uuid := coalesce(nullif(p->>'id', '')::uuid, gen_random_uuid());
  v_type  txn_type := (p->>'type')::txn_type;
  v_total bigint := (p->>'total_amount')::bigint;
  v_group uuid := nullif(p->>'group_id', '')::uuid;
  v_paid  bigint;
  v_owed  bigint;
begin
  if v_type <> 'income' then
    select coalesce(sum((x->>'amount_paid')::bigint), 0) into v_paid
      from jsonb_array_elements(coalesce(p->'payers', '[]')) x;
    select coalesce(sum((x->>'share_amount')::bigint), 0) into v_owed
      from jsonb_array_elements(coalesce(p->'splits', '[]')) x;

    if v_paid <> v_total then
      raise exception 'Payers add up to %, expected %', v_paid, v_total;
    end if;
    if v_owed <> v_total then
      raise exception 'Splits add up to %, expected %', v_owed, v_total;
    end if;

    -- everyone involved must be you or someone you share the group with
    if exists (
      select 1 from (
        select (x->>'user_id')::uuid as u from jsonb_array_elements(p->'payers') x
        union
        select (x->>'user_id')::uuid      from jsonb_array_elements(p->'splits') x
      ) s
      where s.u <> auth.uid()
        and not case when v_group is not null
                     then exists (select 1 from group_members gm where gm.group_id = v_group and gm.user_id = s.u)
                     else shares_group(s.u) end
    ) then
      raise exception 'A participant is not in this group';
    end if;

    -- you can only pick an account for yourself
    if exists (select 1 from jsonb_array_elements(p->'payers') x
               where nullif(x->>'account_id', '') is not null
                 and (x->>'user_id')::uuid <> auth.uid()) then
      raise exception 'You can only choose your own account';
    end if;
  end if;

  update transactions set
    type         = v_type,
    group_id     = v_group,
    description  = p->>'description',
    total_amount = v_total,
    category_id  = nullif(p->>'category_id', '')::uuid,
    account_id   = nullif(p->>'account_id', '')::uuid,
    txn_date     = coalesce((p->>'txn_date')::date, txn_date),
    split_method = nullif(p->>'split_method', '')::split_method,
    notes        = p->>'notes',
    updated_by   = auth.uid()
  where id = v_id and deleted_at is null;

  if not found then
    insert into transactions (id, type, group_id, description, total_amount, category_id,
                              account_id, txn_date, split_method, notes, recurring_rule_id, updated_by)
    values (v_id, v_type, v_group, p->>'description', v_total,
            nullif(p->>'category_id', '')::uuid,
            nullif(p->>'account_id', '')::uuid,
            coalesce((p->>'txn_date')::date, current_date),
            nullif(p->>'split_method', '')::split_method,
            p->>'notes',
            nullif(p->>'recurring_rule_id', '')::uuid,
            auth.uid());
  end if;

  delete from transaction_splits where transaction_id = v_id;

  if v_type = 'income' then
    delete from transaction_payers where transaction_id = v_id;
  else
    -- Re-create payers. If your flatmate edits the bill, they can't see your
    -- accounts, so keep the account you had chosen for your own payer row.
    with old as (
      delete from transaction_payers where transaction_id = v_id
      returning user_id, account_id
    )
    insert into transaction_payers (transaction_id, user_id, account_id, amount_paid)
    select v_id, x.user_id,
           coalesce(x.account_id,
                    case when x.user_id <> auth.uid()
                         then (select o.account_id from old o
                                where o.user_id = x.user_id and o.account_id is not null limit 1)
                    end),
           x.amount_paid
      from jsonb_to_recordset(p->'payers') as x(user_id uuid, account_id uuid, amount_paid bigint);

    insert into transaction_splits (transaction_id, user_id, split_value, share_amount)
    select v_id, x.user_id, x.split_value, x.share_amount
      from jsonb_to_recordset(p->'splits') as x(user_id uuid, split_value numeric, share_amount bigint);
  end if;

  return v_id;
end $$;

-- 7.3 Generate due recurring transactions. Call this when the app opens.
--     SKIP LOCKED + the unique (rule, date) constraint prevent duplicates
--     if both of you open the app at the same moment.
create or replace function public.run_due_recurring()
returns int language plpgsql security invoker set search_path = public as $$
declare
  r     recurring_rules%rowtype;
  v_n   int := 0;
  v_gap interval;
begin
  for r in
    select * from recurring_rules
     where is_active and next_run_on <= current_date
     for update skip locked
  loop
    v_gap := case r.frequency
               when 'daily'   then make_interval(days   => r.interval_count)
               when 'weekly'  then make_interval(weeks  => r.interval_count)
               when 'monthly' then make_interval(months => r.interval_count)
               when 'yearly'  then make_interval(years  => r.interval_count)
             end;

    while r.next_run_on <= current_date and (r.end_on is null or r.next_run_on <= r.end_on) loop
      if not exists (select 1 from transactions
                      where recurring_rule_id = r.id and txn_date = r.next_run_on) then
        perform save_transaction(r.template || jsonb_build_object(
          'txn_date', r.next_run_on, 'recurring_rule_id', r.id));
        v_n := v_n + 1;
      end if;
      r.last_run_on := r.next_run_on;
      r.next_run_on := (r.next_run_on + v_gap)::date;
    end loop;

    update recurring_rules
       set next_run_on = r.next_run_on,
           last_run_on = r.last_run_on,
           is_active   = (r.end_on is null or r.next_run_on <= r.end_on)
     where id = r.id;
  end loop;
  return v_n;
end $$;

-- ---------------------------------------------------------------------
-- 8. VIEWS (security_invoker = RLS applies to whoever queries them)
-- ---------------------------------------------------------------------

-- 8.1 Current balance of each of your accounts
create view public.account_balances with (security_invoker = true) as
select a.id as account_id, a.user_id, a.name, a.type, a.is_archived,
       a.opening_balance
       + coalesce(inc.amt, 0)
       - coalesce(paid.amt, 0)
       - coalesce(s_out.amt, 0)
       + coalesce(s_in.amt, 0) as balance
from public.accounts a
left join lateral (select sum(t.total_amount) amt from public.transactions t
                    where t.account_id = a.id and t.deleted_at is null) inc on true
left join lateral (select sum(tp.amount_paid) amt from public.transaction_payers tp
                     join public.transactions t on t.id = tp.transaction_id and t.deleted_at is null
                    where tp.account_id = a.id) paid on true
left join lateral (select sum(s.amount) amt from public.settlements s
                    where s.from_account_id = a.id and s.deleted_at is null) s_out on true
left join lateral (select sum(s.amount) amt from public.settlements s
                    where s.to_account_id = a.id and s.deleted_at is null) s_in on true;

-- 8.2 Net balance per person per group (group_id NULL = loans outside a group)
--     net > 0  -> others owe this person
--     net < 0  -> this person owes
--     With two people, your net IS the "flatmate owes you / you owe" number.
create view public.member_balances with (security_invoker = true) as
with legs as (
  select t.group_id, tp.user_id, tp.amount_paid as amt
    from public.transaction_payers tp
    join public.transactions t on t.id = tp.transaction_id
   where t.deleted_at is null
  union all
  select t.group_id, ts.user_id, -ts.share_amount
    from public.transaction_splits ts
    join public.transactions t on t.id = ts.transaction_id
   where t.deleted_at is null
  union all
  select s.group_id, s.from_user_id, s.amount  from public.settlements s where s.deleted_at is null
  union all
  select s.group_id, s.to_user_id,  -s.amount from public.settlements s where s.deleted_at is null
)
select group_id, user_id, sum(amt)::bigint as net
  from legs
 group by group_id, user_id;

-- 8.3 What each person actually spent (their share), by category and month
create view public.spending_by_category with (security_invoker = true) as
select ts.user_id,
       date_trunc('month', t.txn_date)::date as month,
       t.category_id,
       (t.group_id is not null) as is_shared,
       sum(ts.share_amount)::bigint as spent
  from public.transaction_splits ts
  join public.transactions t on t.id = ts.transaction_id
 where t.deleted_at is null and t.type in ('expense', 'group_expense')
 group by ts.user_id, month, t.category_id, is_shared;

-- ---------------------------------------------------------------------
-- 9. SEED: default categories
-- ---------------------------------------------------------------------
insert into public.categories (user_id, name, kind, icon) values
  (null, 'Rent',             'expense', '🏠'),
  (null, 'Groceries',        'expense', '🛒'),
  (null, 'Food & Dining',    'expense', '🍔'),
  (null, 'Electricity',      'expense', '💡'),
  (null, 'Internet',         'expense', '📶'),
  (null, 'Gas Cylinder',     'expense', '🔥'),
  (null, 'Maid / Help',      'expense', '🧹'),
  (null, 'Household Items',  'expense', '🧴'),
  (null, 'Transport',        'expense', '🚕'),
  (null, 'Shopping',         'expense', '🛍️'),
  (null, 'Entertainment',    'expense', '🎬'),
  (null, 'Health',           'expense', '💊'),
  (null, 'Subscriptions',    'expense', '📺'),
  (null, 'Other',            'expense', '📦'),
  (null, 'Salary',           'income',  '💰'),
  (null, 'Refund',           'income',  '↩️'),
  (null, 'Other Income',     'income',  '➕');
