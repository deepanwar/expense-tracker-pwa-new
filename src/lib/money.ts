// All money is integer paise (₹1 = 100). See docs/CONVENTIONS.md#money.
// Nothing in this file multiplies or divides a float to get paise.

export type Paise = number

/**
 * Parse what the user typed ("1,234.5", "₹ 99", ".75") into paise.
 * Returns null for empty or invalid input, or more than 2 decimal places.
 */
export function parseRupees(input: string): Paise | null {
  const cleaned = input.replace(/[₹,\s]/g, '')
  const match = /^(\d*)(?:\.(\d{0,2}))?$/.exec(cleaned)
  if (!match) return null
  const [, whole, frac = ''] = match
  if (whole === '' && frac === '') return null
  const paise = Number(whole || '0') * 100 + Number(frac.padEnd(2, '0'))
  return Number.isSafeInteger(paise) ? paise : null
}

const groupFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

/**
 * Format paise as Indian rupees: 123456 -> "₹1,234.56", 120000 -> "₹1,200".
 * Set `alwaysShowPaise` to keep ".00" (e.g. for CSV or UPI amounts).
 */
export function formatINR(paise: Paise, { alwaysShowPaise = false } = {}): string {
  const sign = paise < 0 ? '-' : ''
  const abs = Math.abs(paise)
  const rupees = Math.trunc(abs / 100)
  const rest = abs % 100
  const fraction = rest === 0 && !alwaysShowPaise ? '' : `.${String(rest).padStart(2, '0')}`
  return `${sign}₹${groupFormatter.format(rupees)}${fraction}`
}

/** Paise as a plain "1234.50" string with no symbol or grouping (UPI `am`, CSV). */
export function toRupeeString(paise: Paise): string {
  const sign = paise < 0 ? '-' : ''
  const abs = Math.abs(paise)
  return `${sign}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

/** Paise as editable input text: 123450 -> "1234.50", 120000 -> "1200", 0 -> "". Sign is dropped. */
export function paiseToInput(paise: Paise): string {
  if (paise === 0) return ''
  return toRupeeString(Math.abs(paise)).replace(/\.00$/, '')
}

export function sumPaise(values: readonly Paise[]): Paise {
  return values.reduce((a, b) => a + b, 0)
}

export type ShareRow = { user_id: string; share_amount: Paise }

/**
 * Split `total` equally between `userIds`. Leftover paise go to the payer,
 * or to the first person if the payer is not in the split, so the shares
 * always add up to exactly `total`.
 */
export function splitEqual(total: Paise, userIds: readonly string[], payerId?: string): ShareRow[] {
  if (!Number.isSafeInteger(total) || total < 0) throw new Error('total must be a non-negative integer in paise')
  if (userIds.length === 0) throw new Error('at least one person is needed to split')
  if (new Set(userIds).size !== userIds.length) throw new Error('duplicate person in split')

  const base = Math.floor(total / userIds.length)
  const leftover = total - base * userIds.length
  const receiver = payerId && userIds.includes(payerId) ? payerId : userIds[0]

  return userIds.map((user_id) => ({
    user_id,
    share_amount: base + (user_id === receiver ? leftover : 0),
  }))
}
