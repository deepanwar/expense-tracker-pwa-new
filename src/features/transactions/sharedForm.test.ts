import { describe, expect, it } from 'vitest'
import { buildGroupExpensePayload } from './payload'
import { emptySharedValues, payersOf, sharedTotals, sharedValuesFromPersonal, sharedValuesFromTxn, splitOf, switchGroup } from './sharedForm'

const members = ['mate', 'me']

describe('shared form state', () => {
  it('starts with me paying and an equal split, me first', () => {
    const v = emptySharedValues('me', members)
    expect(v.paidBy).toBe('me')
    expect(v.equalIds).toEqual(['me', 'mate'])
    expect(v.payerRows.map((r) => r.userId)).toEqual(['me', 'mate'])
  })

  it('single payer pays the total; only my row carries an account', () => {
    const v = { ...emptySharedValues('me', members), accountId: 'card' }
    expect(payersOf(v, 'me', 1000)).toEqual([{ userId: 'me', accountId: 'card', amount: 1000 }])
    expect(payersOf({ ...v, paidBy: 'mate' }, 'me', 1000)).toEqual([{ userId: 'mate', accountId: null, amount: 1000 }])
  })

  it('computes live totals and the equal-split preview', () => {
    const v = emptySharedValues('me', members)
    const multi = {
      ...v,
      paidBy: 'multiple',
      payerRows: v.payerRows.map((r) => ({ ...r, text: r.userId === 'me' ? '6' : '4.01' })),
    }
    const t = sharedTotals(multi, 'me', ['me', 'mate'], 1001)
    expect(t.paid).toBe(1001)
    expect(t.owed).toBe(1001)
    expect(Object.fromEntries(t.equalShares)).toEqual({ me: 501, mate: 500 })

    const exact = { ...v, splitMethod: 'exact' as const, exactText: { me: '7', mate: '' } }
    expect(sharedTotals(exact, 'me', ['me', 'mate'], 1000).owed).toBe(700)
    expect(splitOf(exact, ['me', 'mate'])).toEqual({
      method: 'exact',
      shares: [
        { userId: 'me', amount: 700 },
        { userId: 'mate', amount: 0 },
      ],
    })
  })

  it('turns a personal expense into a shared one, keeping its id and details', () => {
    const v = sharedValuesFromPersonal(
      {
        type: 'expense',
        amount: 100001,
        description: 'Groceries',
        categoryId: 'groc',
        accountId: 'card',
        date: '2026-11-03',
        notes: 'weekly',
      },
      'me',
      members,
    )
    const payload = buildGroupExpensePayload({
      id: 'txn',
      me: 'me',
      groupId: 'flat',
      amount: 100001,
      description: v.description,
      categoryId: v.categoryId,
      date: v.date,
      notes: v.notes,
      payers: payersOf(v, 'me', 100001),
      split: splitOf(v, ['me', 'mate']),
    })
    expect(v.amountText).toBe('1000.01')
    expect(payload).toMatchObject({
      id: 'txn',
      type: 'group_expense',
      group_id: 'flat',
      category_id: 'groc',
      txn_date: '2026-11-03',
      notes: 'weekly',
      payers: [{ user_id: 'me', account_id: 'card', amount_paid: 100001 }],
    })
    expect(payload.splits.map((s) => [s.user_id, s.share_amount])).toEqual([
      ['me', 50001],
      ['mate', 50000],
    ])
  })

  it('moving to another group keeps the details and starts payers and split over', () => {
    const v = {
      ...emptySharedValues('me', members),
      amountText: '900',
      description: 'Cab',
      accountId: 'card',
      paidBy: 'mate',
      splitMethod: 'exact' as const,
      exactText: { me: '450', mate: '450' },
    }
    const moved = switchGroup(v, 'me', ['amit', 'me', 'neha'])
    expect(moved).toMatchObject({ amountText: '900', description: 'Cab', accountId: 'card', paidBy: 'me', exactText: {} })
    expect(moved.equalIds).toEqual(['me', 'amit', 'neha'])
    expect(moved.payerRows.map((r) => r.userId)).toEqual(['me', 'amit', 'neha'])
    expect(switchGroup(v, 'me', ['me', 'mate', 'amit']).paidBy).toBe('mate')
  })

  it('reopens a saved bill: flatmate paid, equal split', () => {
    const v = sharedValuesFromTxn(
      {
        type: 'group_expense',
        total_amount: 120000,
        account_id: null,
        description: 'Groceries',
        category_id: 'groc',
        txn_date: '2026-12-01',
        notes: null,
        split_method: 'equal',
        transaction_payers: [{ user_id: 'mate', account_id: null, amount_paid: 120000 }],
        transaction_splits: [
          { user_id: 'me', share_amount: 60000 },
          { user_id: 'mate', share_amount: 60000 },
        ],
      },
      'me',
      members,
    )
    expect(v.paidBy).toBe('mate')
    expect(v.amountText).toBe('1200')
    expect(v.equalIds).toEqual(['me', 'mate'])
  })

  it('reopens a saved bill: two of my accounts, exact split', () => {
    const v = sharedValuesFromTxn(
      {
        type: 'group_expense',
        total_amount: 100000,
        account_id: null,
        description: 'Rent',
        category_id: null,
        txn_date: '2026-12-01',
        notes: 'Dec',
        split_method: 'exact',
        transaction_payers: [
          { user_id: 'me', account_id: 'bank', amount_paid: 70000 },
          { user_id: 'me', account_id: 'cash', amount_paid: 30000 },
        ],
        transaction_splits: [
          { user_id: 'me', share_amount: 40000 },
          { user_id: 'mate', share_amount: 60000 },
        ],
      },
      'me',
      members,
    )
    expect(v.paidBy).toBe('multiple')
    expect(v.payerRows.map((r) => [r.userId, r.accountId, r.text])).toEqual([
      ['me', 'bank', '700'],
      ['me', 'cash', '300'],
      ['mate', null, ''],
    ])
    expect(v.splitMethod).toBe('exact')
    expect(v.exactText).toEqual({ me: '400', mate: '600' })
  })
})
