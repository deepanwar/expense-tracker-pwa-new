import { BanknoteIcon, CircleDollarSignIcon, CreditCardIcon, LandmarkIcon, WalletIcon, type LucideIcon } from 'lucide-react'
import type { Enums } from '@/lib/database.types'

export type AccountType = Enums<'account_type'>

export const ACCOUNT_TYPES: { value: AccountType; label: string; icon: LucideIcon }[] = [
  { value: 'bank', label: 'Bank account', icon: LandmarkIcon },
  { value: 'cash', label: 'Cash', icon: BanknoteIcon },
  { value: 'credit_card', label: 'Credit card', icon: CreditCardIcon },
  { value: 'wallet', label: 'Wallet / UPI Lite', icon: WalletIcon },
  { value: 'other', label: 'Other', icon: CircleDollarSignIcon },
]

export function accountTypeMeta(type: AccountType) {
  return ACCOUNT_TYPES.find((t) => t.value === type) ?? ACCOUNT_TYPES[ACCOUNT_TYPES.length - 1]!
}
