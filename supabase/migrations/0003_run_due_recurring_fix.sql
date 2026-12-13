-- 0003: fixes for run_due_recurring() (docs/DATABASE.md known issue 1).
--
-- 1. Only the caller's own rules run. Before, the flatmate's app also picked
--    up my group rules; their templates carry my account on my payer row, so
--    save_transaction raised "You can only choose your own account" and the
--    whole call failed on every app open.
-- 2. Takes the caller's local date (the app sends it; India is UTC+5:30), so
--    a rule due "today" isn't missed until 05:30 IST. Clamped to at most
--    one day past the server date, so a wrong clock can't create future rows.
-- 3. A rule that fails (e.g. its account was archived and later rejected)
--    is skipped with a warning instead of aborting every other rule. Its
--    next_run_on is not advanced, so it is retried on the next app open.
-- 4. Dates are counted from start_on (start_on + k * interval), so a monthly
--    rule that starts on the 31st runs on the last day of short months and
--    returns to the 31st, instead of drifting to the 28th forever.
--
-- The old zero-argument function is replaced; grants are re-applied.

drop function if exists public.run_due_recurring();

create function public.run_due_recurring(p_today date default null)
returns int language plpgsql security invoker set search_path = public as $$
declare
  r       recurring_rules%rowtype;
  v_today date := least(coalesce(p_today, current_date), current_date + 1);
  v_n     int := 0;
  v_rule  int;
  v_gap   interval;
  v_k     int;
  v_next  date;
  v_last  date;
begin
  for r in
    select * from recurring_rules
     where is_active
       and created_by = auth.uid()
       and next_run_on <= v_today
     for update skip locked
  loop
    begin
      v_gap := case r.frequency
                 when 'daily'   then make_interval(days   => r.interval_count)
                 when 'weekly'  then make_interval(weeks  => r.interval_count)
                 when 'monthly' then make_interval(months => r.interval_count)
                 when 'yearly'  then make_interval(years  => r.interval_count)
               end;

      -- Which occurrence next_run_on is, counted from start_on.
      v_k := 0;
      while (r.start_on + v_k * v_gap)::date < r.next_run_on loop
        v_k := v_k + 1;
      end loop;

      v_rule := 0;
      v_last := r.last_run_on;
      v_next := (r.start_on + v_k * v_gap)::date;
      while v_next <= v_today and (r.end_on is null or v_next <= r.end_on) loop
        -- Includes soft-deleted rows: a deleted occurrence is not recreated.
        if not exists (select 1 from transactions
                        where recurring_rule_id = r.id and txn_date = v_next) then
          perform save_transaction(r.template || jsonb_build_object(
            'txn_date', v_next, 'recurring_rule_id', r.id));
          v_rule := v_rule + 1;
        end if;
        v_last := v_next;
        v_k    := v_k + 1;
        v_next := (r.start_on + v_k * v_gap)::date;
      end loop;

      update recurring_rules
         set next_run_on = v_next,
             last_run_on = v_last,
             is_active   = (r.end_on is null or v_next <= r.end_on),
             updated_at  = now()
       where id = r.id;

      v_n := v_n + v_rule;
    exception when others then
      raise warning 'run_due_recurring: rule % skipped: %', r.id, sqlerrm;
    end;
  end loop;
  return v_n;
end $$;

grant execute on function public.run_due_recurring(date) to authenticated;
revoke execute on function public.run_due_recurring(date) from public, anon;
