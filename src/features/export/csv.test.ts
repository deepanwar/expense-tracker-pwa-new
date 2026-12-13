import { describe, expect, it } from 'vitest'
import { settlementsCsv, toCsv, transactionsCsv } from './csv'

const lines = (csv: string) => csv.replace(/^﻿/, '').trimEnd().split('\r\n')

describe('csv', () => {
  it('quotes commas, quotes and newlines; starts with a BOM', () => {
    const csv = toCsv(['a', 'b'], [['x, y', 'say "hi"'], ['line\nbreak', null]])
    expect(csv.startsWith('﻿')).toBe(true)
    expect(lines(csv)).toEqual(['a,b', '"x, y","say ""hi"""', '"line\nbreak",'])
  })

  it('writes transactions from my side, without the flatmate’s account', () => {
    const csv = transactionsCsv(
      [
        {
          txn_date: '2026-12-13',
          type: 'group_expense',
          description: '=SUM(A1)',
          category_id: 'groc',
          account_id: null,
          total_amount: 120050,
          notes: null,
          transaction_payers: [
            { user_id: 'me', account_id: 'card', amount_paid: 100000 },
            { user_id: 'mate', account_id: 'their-card', amount_paid: 20050 },
          ],
          transaction_splits: [
            { user_id: 'me', share_amount: 60025 },
            { user_id: 'mate', share_amount: 60025 },
          ],
        },
        {
          txn_date: '2026-12-01',
          type: 'income',
          description: 'Salary',
          category_id: null,
          account_id: 'bank',
          total_amount: 8500000,
          notes: 'Dec',
          transaction_payers: [],
          transaction_splits: [],
        },
      ],
      'me',
      () => 'Rahul',
      (id) => (id === 'groc' ? 'Groceries' : undefined),
      (id) => ({ card: 'HDFC Card', bank: 'SBI' })[id],
    )
    expect(lines(csv)).toEqual([
      'Date,Type,Description,Category,Total,I paid,My share,Net,My account,Paid by,Notes',
      "2026-12-13,Shared expense,'=SUM(A1),Groceries,1200.50,1000.00,600.25,399.75,HDFC Card,Me; Rahul,",
      '2026-12-01,Income,Salary,,85000.00,0.00,0.00,0.00,SBI,,Dec',
    ])
  })

  it('writes settlements', () => {
    const csv = settlementsCsv(
      [
        {
          settled_on: '2026-12-10',
          from_user_id: 'me',
          to_user_id: 'mate',
          amount: 60000,
          method: 'upi',
          payment_app: 'phonepe',
          note: null,
        },
      ],
      'me',
      () => 'Rahul',
    )
    expect(lines(csv)[1]).toBe('2026-12-10,Me,Rahul,600.00,upi,phonepe,')
  })
})
