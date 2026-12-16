import { describe, expect, it } from 'vitest'
import { sumPaise } from '@/lib/money'
import { describeLoan, describeShared, myAccountId, myAmount } from './display'
import { buildGroupExpensePayload, buildLoanPayload, buildPersonalPayload, type PersonalTxnInput } from './payload'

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

describe('buildGroupExpensePayload', () => {
  const shared = {
    me: 'me',
    groupId: 'flat',
    amount: 120000,
    description: 'Groceries',
    categoryId: 'groc',
    date: '2026-12-13',
    notes: '',
    payers: [{ userId: 'me', accountId: 'card', amount: 120000 }],
    split: { method: 'equal' as const, userIds: ['me', 'mate'] },
  }

  it('matches the CLAUDE.md example: I paid by card, split equally', () => {
    expect(buildGroupExpensePayload(shared)).toEqual({
      type: 'group_expense',
      group_id: 'flat',
      description: 'Groceries',
      total_amount: 120000,
      category_id: 'groc',
      account_id: null,
      txn_date: '2026-12-13',
      split_method: 'equal',
      notes: null,
      payers: [{ user_id: 'me', account_id: 'card', amount_paid: 120000 }],
      splits: [
        { user_id: 'me', split_value: 1, share_amount: 60000 },
        { user_id: 'mate', split_value: 1, share_amount: 60000 },
      ],
    })
  })

  it('gives leftover paise to the payer on an equal split', () => {
    const p = buildGroupExpensePayload({
      ...shared,
      amount: 1001,
      payers: [{ userId: 'mate', accountId: null, amount: 1001 }],
    })
    expect(p.splits.map((s) => [s.user_id, s.share_amount])).toEqual([
      ['me', 500],
      ['mate', 501],
    ])
  })

  it('never sends an account for the other person', () => {
    const p = buildGroupExpensePayload({
      ...shared,
      payers: [
        { userId: 'me', accountId: 'card', amount: 70000 },
        { userId: 'mate', accountId: 'their-card', amount: 50000 },
      ],
    })
    expect(p.payers).toEqual([
      { user_id: 'me', account_id: 'card', amount_paid: 70000 },
      { user_id: 'mate', account_id: null, amount_paid: 50000 },
    ])
  })

  it('merges rows for the same person and account, keeps different accounts apart', () => {
    const p = buildGroupExpensePayload({
      ...shared,
      payers: [
        { userId: 'me', accountId: 'card', amount: 50000 },
        { userId: 'me', accountId: 'cash', amount: 20000 },
        { userId: 'me', accountId: 'card', amount: 50000 },
      ],
    })
    expect(p.payers).toEqual([
      { user_id: 'me', account_id: 'card', amount_paid: 100000 },
      { user_id: 'me', account_id: 'cash', amount_paid: 20000 },
    ])
  })

  it('supports exact splits and drops zero shares', () => {
    const p = buildGroupExpensePayload({
      ...shared,
      split: {
        method: 'exact',
        shares: [
          { userId: 'me', amount: 120000 },
          { userId: 'mate', amount: 0 },
        ],
      },
    })
    expect(p.split_method).toBe('exact')
    expect(p.splits).toEqual([{ user_id: 'me', split_value: null, share_amount: 120000 }])
  })

  it('rejects totals that do not add up, and my payer row without an account', () => {
    expect(() =>
      buildGroupExpensePayload({ ...shared, payers: [{ userId: 'me', accountId: 'card', amount: 100000 }] }),
    ).toThrow(/Payers/)
    expect(() =>
      buildGroupExpensePayload({
        ...shared,
        split: { method: 'exact', shares: [{ userId: 'me', amount: 100 }] },
      }),
    ).toThrow(/Splits/)
    expect(() =>
      buildGroupExpensePayload({ ...shared, payers: [{ userId: 'me', accountId: null, amount: 120000 }] }),
    ).toThrow(/account/)
  })
})

describe('describeShared', () => {
  const fmt = (p: number) => `₹${p / 100}`
  const names = (u: string) => (u === 'mate' ? 'Rahul' : u)
  const bill = (payers: [string, number][], splits: [string, number][]) => ({
    type: 'group_expense' as const,
    total_amount: 120000,
    account_id: null,
    transaction_payers: payers.map(([user_id, amount_paid]) => ({ user_id, account_id: null, amount_paid })),
    transaction_splits: splits.map(([user_id, share_amount]) => ({ user_id, share_amount })),
  })

  it('says who paid and what I owe or lent', () => {
    const split: [string, number][] = [
      ['me', 60000],
      ['mate', 60000],
    ]
    expect(describeShared(bill([['mate', 120000]], split), 'me', names, fmt)).toBe('Rahul paid ₹1200 · you owe ₹600')
    expect(describeShared(bill([['me', 120000]], split), 'me', names, fmt)).toBe('You paid ₹1200 · you lent ₹600')
    expect(
      describeShared(
        bill(
          [
            ['me', 60000],
            ['mate', 60000],
          ],
          split,
        ),
        'me',
        names,
        fmt,
      ),
    ).toBe('You & Rahul paid · settled')
    expect(describeShared(bill([['mate', 120000]], [['neha', 120000]]), 'me', names, fmt)).toBe(
      'Rahul paid ₹1200 · you’re not in this one',
    )
  })
})

describe('buildLoanPayload', () => {
  const loan = {
    me: 'me',
    otherId: 'mate',
    groupId: 'flat',
    direction: 'lent' as const,
    amount: 50000,
    accountId: 'bank',
    description: ' Loan to Rahul ',
    date: '2026-12-13',
    notes: '',
  }

  it('lend: I pay from my account, the flatmate owes all of it (DATABASE.md example)', () => {
    expect(buildLoanPayload(loan)).toEqual({
      type: 'loan',
      group_id: 'flat',
      description: 'Loan to Rahul',
      total_amount: 50000,
      category_id: null,
      account_id: null,
      txn_date: '2026-12-13',
      split_method: 'exact',
      notes: null,
      payers: [{ user_id: 'me', account_id: 'bank', amount_paid: 50000 }],
      splits: [{ user_id: 'mate', split_value: null, share_amount: 50000 }],
    })
  })

  it('borrow: the flatmate pays with no account, my share is all of it', () => {
    const p = buildLoanPayload({ ...loan, direction: 'borrowed', accountId: 'bank' })
    expect(p.payers).toEqual([{ user_id: 'mate', account_id: null, amount_paid: 50000 }])
    expect(p.splits).toEqual([{ user_id: 'me', split_value: null, share_amount: 50000 }])
  })

  it('requires my account when I lend', () => {
    expect(() => buildLoanPayload({ ...loan, accountId: null })).toThrow(/account/)
  })

  it('reads from my side in the list, and does not count as spending', () => {
    const fmt = (p: number) => `₹${p / 100}`
    const names = () => 'Rahul'
    const p = buildLoanPayload(loan)
    const txn = { ...p, transaction_payers: p.payers, transaction_splits: p.splits }
    expect(describeLoan(txn, 'me', names, fmt)).toBe('You lent Rahul ₹500')
    expect(describeLoan(txn, 'mate', () => 'Deepak', fmt)).toBe('Deepak lent you ₹500')
    expect(describeLoan(txn, 'neha', (u) => (u === 'me' ? 'Deepak' : 'Rahul'), fmt)).toBe('Deepak lent Rahul ₹500')
    expect(myAmount(txn, 'me')).toBe(0)
  })
})
