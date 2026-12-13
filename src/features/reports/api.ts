import { supabase } from '@/lib/supabase'
import { addMonths } from './report'

/** My spend rows for `month` and the month before (spending_by_category; filter by user, RLS shows the flatmate too). */
export async function getSpending(me: string, month: string) {
  const { data, error } = await supabase
    .from('spending_by_category')
    .select('month, category_id, is_shared, spent')
    .eq('user_id', me)
    .in('month', [addMonths(month, -1), month])
  if (error) throw error
  return data
}
