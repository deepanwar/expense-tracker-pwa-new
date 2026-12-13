import type { Enums, Tables } from '@/lib/database.types'
import { supabase } from '@/lib/supabase'

export type Category = Tables<'categories'>
export type CategoryKind = Enums<'category_kind'>

export type CategoryInput = {
  name: string
  kind: CategoryKind
  icon: string | null
  color: string | null
  is_archived: boolean
}

/**
 * Every category I can see: system defaults (user_id NULL), mine, and my
 * flatmate's (so shared expenses can show their names).
 */
export async function listCategories(): Promise<Category[]> {
  const { data, error } = await supabase.from('categories').select('*').order('name')
  if (error) throw error
  return data
}

export async function createCategory(userId: string, input: CategoryInput): Promise<void> {
  const { error } = await supabase.from('categories').insert({ ...input, user_id: userId })
  if (error) throw error
}

export async function updateCategory(id: string, input: Omit<CategoryInput, 'kind'>): Promise<void> {
  const { error } = await supabase.from('categories').update(input).eq('id', id)
  if (error) throw error
}
