import { describe, expect, it } from 'vitest'
import { balanceHeadline, buildSettlement, describeSettlement, settleNote } from './settlement'

const fmt = (p: number) => `₹${p / 100}`

describe('settlements', () => {
  const base = {
    me: 'me',
    otherId: 'mate',
    groupId: 'flat',
    amount: 60000,
    accountId: 'bank',
    method: 'upi' as const,
    paymentApp: 'phonepe',
    date: '2026-12-13',
    note: '',
  }

  it('I paid: from me, my account on the from side, UPI app kept', () => {
    expect(buildSettlement({ ...base, id: 's1', iPaid: true })).toEqual({
      id: 's1',
      group_id: 'flat',
      from_user_id: 'me',
      to_user_id: 'mate',
      amount: 60000,
      from_account_id: 'bank',
      to_account_id: null,
      method: 'upi',
      payment_app: 'phonepe',
      settled_on: '2026-12-13',
      note: null,
    })
  })

  it('I received in cash: my account on the to side, no app', () => {
    const s = buildSettlement({ ...base, iPaid: false, method: 'cash' })
    expect([s.from_user_id, s.to_user_id, s.from_account_id, s.to_account_id, s.payment_app]).toEqual([
      'mate',
      'me',
      null,
      'bank',
      null,
    ])
  })

  it('describes from my side', () => {
    const names = () => 'Rahul'
    expect(describeSettlement({ from_user_id: 'me', to_user_id: 'mate', amount: 60000 }, 'me', names, fmt)).toBe(
      'You paid Rahul ₹600',
    )
    expect(describeSettlement({ from_user_id: 'mate', to_user_id: 'me', amount: 60000 }, 'me', names, fmt)).toBe(
      'Rahul paid you ₹600',
    )
    expect(balanceHeadline(500, 'Rahul', fmt)).toBe('Rahul owes you ₹5')
    expect(balanceHeadline(-500, 'Rahul', fmt)).toBe('You owe Rahul ₹5')
    expect(balanceHeadline(0, 'Rahul', fmt)).toBe('Nothing to settle with Rahul')
    const people = (u: string) => (u === 'neha' ? 'Neha' : 'Rahul')
    expect(describeSettlement({ from_user_id: 'neha', to_user_id: 'mate', amount: 100 }, 'me', people, fmt)).toBe(
      'Neha paid Rahul ₹1',
    )
  })
  it('keeps the UPI note plain', () => {
    expect(settleNote('Goa trip 🏖️ & co')).toBe('Goa trip co settle up')
    expect(settleNote('गोवा')).toBe('settle up')
  })
})
