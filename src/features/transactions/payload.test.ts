import { describe, expect, it } from 'vitest'
import { sumPaise } from '@/lib/money'
import { myAccountId, myAmount } from './display'
import { buildPersonalPayload, type PersonalTxnInput } from './payload'

const base: PersonalTxnInput = {
  type: 'expense',
  userId: 'me',
  amount: 25000,
  accountId: 'wallet',
  categoryId: 'food',
  description: '  Lunch ',
  date: '2026-12-13',
  notes: '  ',
}

describe('buildPersonalPayload', () => {
  it('builds a personal expense: I pay all from my account and my split is 100%', () => {
    const p = buildPersonalPayload(base)
    expect(p).toEqual({
      type: 'expense',
      group_id: null,
      description: 'Lunch',
      total_amount: 25000,
      category_id: 'food',
      account_id: null,
      txn_date: '2026-12-13',
      split_method: 'exact',
      notes: null,
      payers: [{ user_id: 'me', account_id: 'wallet', amount_paid: 25000 }],
      splits: [{ user_id: 'me', split_value: null, share_amount: 25000 }],
    })
    // The server rejects totals that don't match.
    expect(sumPaise(p.payers.map((x) => x.amount_paid))).toBe(p.total_amount)
    expect(sumPaise(p.splits.map((x) => x.share_amount))).toBe(p.total_amount)
  })

  it('builds income with the account on the transaction and no payers or splits', () => {
    const p = buildPersonalPayload({ ...base, type: 'income', accountId: 'bank', notes: 'Dec' })
    expect(p).toMatchObject({ type: 'income', account_id: 'bank', split_method: null, notes: 'Dec' })
    expect(p.payers).toEqual([])
    expect(p.splits).toEqual([])
  })

  it('passes id only when editing', () => {
    expect(buildPersonalPayload(base)).not.toHaveProperty('id')
    expect(buildPersonalPayload({ ...base, id: 't1' }).id).toBe('t1')
  })

  it.each([0, -100, 10.5])('rejects amount %s', (amount) => {
    expect(() => buildPersonalPayload({ ...base, amount })).toThrow()
  })
})

describe('myAmount / myAccountId', () => {
  const expense = {
    type: 'expense' as const,
    total_amount: 25000,
    account_id: null,
    transaction_payers: [{ user_id: 'me', account_id: 'wallet', amount_paid: 25000 }],
    transaction_splits: [{ user_id: 'me', share_amount: 25000 }],
  }

  it('shows expenses as minus my share, income as plus the total', () => {
    expect(myAmount(expense, 'me')).toBe(-25000)
    expect(myAmount({ ...expense, type: 'income', transaction_payers: [], transaction_splits: [] }, 'me')).toBe(25000)
  })

  it('uses my share, not the total, for shared bills', () => {
    const shared = {
      ...expense,
      type: 'group_expense' as const,
      total_amount: 120000,
      transaction_splits: [
        { user_id: 'me', share_amount: 60000 },
        { user_id: 'mate', share_amount: 60000 },
      ],
    }
    expect(myAmount(shared, 'me')).toBe(-60000)
  })

  it('finds my account from my payer row, or the income account', () => {
    expect(myAccountId(expense, 'me')).toBe('wallet')
    expect(myAccountId(expense, 'mate')).toBeNull()
    expect(myAccountId({ ...expense, type: 'income', account_id: 'bank' }, 'me')).toBe('bank')
  })
})
