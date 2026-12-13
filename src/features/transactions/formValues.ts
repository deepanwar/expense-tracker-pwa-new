import { todayISO } from '@/lib/dates'
import type { Paise } from '@/lib/money'

/** State of the personal transaction form. */
export type PersonalTxnValues = {
  type: 'expense' | 'income'
  amount: Paise | null
  description: string
  categoryId: string | null
  accountId: string | null
  date: string
  notes: string
}

export function emptyValues(type: 'expense' | 'income' = 'expense'): PersonalTxnValues {
  return { type, amount: null, description: '', categoryId: null, accountId: null, date: todayISO(), notes: '' }
}
