import type { Json } from '@/lib/database.types'
import { supabase } from '@/lib/supabase'
import type { SaveTransactionPayload } from '@/features/transactions/payload'
import type { Frequency } from './schedule'

const RULE_SELECT =
  'id, created_by, group_id, name, template, frequency, interval_count, start_on, end_on, next_run_on, last_run_on, is_active'

/**
 * My rules only. RLS also shows the flatmate's group rules, but only the
 * creator's app runs a rule (migration 0003), so only the creator edits it.
 */
export async function listRules(me: string) {
  const { data, error } = await supabase
    .from('recurring_rules')
    .select(RULE_SELECT)
    .eq('created_by', me)
    .order('is_active', { ascending: false })
    .order('next_run_on')
  if (error) throw error
  return data
}

export type Rule = Awaited<ReturnType<typeof listRules>>[number]

export async function getRule(id: string) {
  const { data, error } = await supabase.from('recurring_rules').select(RULE_SELECT).eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

export type RuleInput = {
  name: string
  group_id: string | null
  template: SaveTransactionPayload
  frequency: Frequency
  interval_count: number
  start_on: string
  end_on: string | null
  next_run_on: string
  is_active: boolean
}

export async function saveRule({ id, input }: { id?: string; input: RuleInput }): Promise<void> {
  const row = { ...input, template: input.template as unknown as NonNullable<Json> }
  const { error } = id
    ? await supabase.from('recurring_rules').update(row).eq('id', id)
    : await supabase.from('recurring_rules').insert(row)
  if (error) throw error
}

export async function setRuleActive(id: string, active: boolean, nextRunOn: string): Promise<void> {
  const { error } = await supabase
    .from('recurring_rules')
    .update({ is_active: active, next_run_on: nextRunOn })
    .eq('id', id)
  if (error) throw error
}

/** Hard delete is fine here: past transactions keep their data (recurring_rule_id is set to NULL). */
export async function deleteRule(id: string): Promise<void> {
  const { error } = await supabase.from('recurring_rules').delete().eq('id', id)
  if (error) throw error
}

/** Creates any due transactions for my rules. Returns how many were created. */
export async function runDueRecurring(today: string): Promise<number> {
  const { data, error } = await supabase.rpc('run_due_recurring', { p_today: today })
  if (error) throw error
  return data
}
