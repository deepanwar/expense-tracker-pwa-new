import { describe, expect, it } from 'vitest'
import { formatINR, paiseToInput, parseRupees, splitEqual, sumPaise, toRupeeString } from './money'

describe('parseRupees', () => {
  it.each([
    ['0', 0],
    ['1', 100],
    ['1200', 120000],
    ['1,234.5', 123450],
    ['1,23,456.78', 12345678],
    ['₹ 99', 9900],
    ['.75', 75],
    ['10.', 1000],
    ['0.1', 10],
    ['0.29', 29], // parseFloat('0.29') * 100 = 28.999999999999996
    ['1.15', 115], // parseFloat('1.15') * 100 = 114.99999999999999
  ])('%s -> %i paise', (input, expected) => {
    expect(parseRupees(input)).toBe(expected)
  })

  it.each(['', '.', 'abc', '1.234', '-5', '1.2.3', '1e3'])('rejects %j', (input) => {
    expect(parseRupees(input)).toBeNull()
  })
})

describe('formatINR', () => {
  it('formats with Indian grouping and hides .00 by default', () => {
    expect(formatINR(120000)).toBe('₹1,200')
    expect(formatINR(12345678)).toBe('₹1,23,456.78')
    expect(formatINR(5)).toBe('₹0.05')
    expect(formatINR(0)).toBe('₹0')
  })

  it('handles negatives and alwaysShowPaise', () => {
    expect(formatINR(-60050)).toBe('-₹600.50')
    expect(formatINR(100, { alwaysShowPaise: true })).toBe('₹1.00')
  })
})

describe('toRupeeString', () => {
  it('gives a plain 2dp string', () => {
    expect(toRupeeString(123450)).toBe('1234.50')
    expect(toRupeeString(7)).toBe('0.07')
  })
})

describe('paiseToInput', () => {
  it('round-trips through parseRupees', () => {
    for (const paise of [1, 50, 100, 123450, 120000, 99999999]) {
      expect(parseRupees(paiseToInput(paise))).toBe(paise)
    }
  })

  it('drops .00, the sign, and shows 0 as empty', () => {
    expect(paiseToInput(120000)).toBe('1200')
    expect(paiseToInput(-5050)).toBe('50.50')
    expect(paiseToInput(0)).toBe('')
  })
})

describe('splitEqual', () => {
  it('splits evenly when divisible', () => {
    expect(splitEqual(120000, ['me', 'mate'], 'me')).toEqual([
      { user_id: 'me', share_amount: 60000 },
      { user_id: 'mate', share_amount: 60000 },
    ])
  })

  it('gives leftover paise to the payer', () => {
    const shares = splitEqual(100, ['a', 'b', 'c'], 'b')
    expect(shares.map((s) => s.share_amount)).toEqual([33, 34, 33])
  })

  it('gives leftover paise to the first person when the payer is not in the split', () => {
    const shares = splitEqual(101, ['a', 'b'], 'outsider')
    expect(shares.map((s) => s.share_amount)).toEqual([51, 50])
  })

  it('always sums exactly to the total', () => {
    for (const total of [1, 2, 99, 100, 101, 999_999, 123_457]) {
      for (const n of [1, 2, 3, 4, 7]) {
        const ids = Array.from({ length: n }, (_, i) => `u${i}`)
        expect(sumPaise(splitEqual(total, ids).map((s) => s.share_amount))).toBe(total)
      }
    }
  })

  it('rejects bad input', () => {
    expect(() => splitEqual(100, [])).toThrow()
    expect(() => splitEqual(10.5, ['a'])).toThrow()
    expect(() => splitEqual(100, ['a', 'a'])).toThrow()
  })
})
