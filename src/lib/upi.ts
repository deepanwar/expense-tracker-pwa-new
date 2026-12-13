// UPI deep links for "Settle up". Pure: no DOM, unit-tested.
// Flow (CLAUDE.md "UPI Settle up"): preferred app via Android intent ->
// generic upi://pay chooser -> QR code + copy UPI ID. iOS: QR + UPI ID first.

import { toRupeeString, type Paise } from './money'

export const UPI_APPS = [
  { id: 'gpay', label: 'Google Pay', androidPackage: 'com.google.android.apps.nbu.paisa.user' },
  { id: 'phonepe', label: 'PhonePe', androidPackage: 'com.phonepe.app' },
  { id: 'paytm', label: 'Paytm', androidPackage: 'net.one97.paytm' },
  { id: 'bhim', label: 'BHIM', androidPackage: 'in.org.npci.upiapp' },
] as const

export type UpiAppId = (typeof UPI_APPS)[number]['id']

export function upiApp(id: string | null | undefined) {
  return UPI_APPS.find((a) => a.id === id)
}

/** name@handle, e.g. rahul@okaxis or 9876543210@ybl. */
export function isValidUpiId(value: string): boolean {
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/.test(value.trim())
}

export type UpiPayment = {
  /** Payee UPI ID (pa). */
  upiId: string
  /** Payee name (pn). */
  name: string
  /** Omit for a "pay me" QR where the payer types the amount. */
  amount?: Paise
  /** Shown to both sides (tn). */
  note: string
  /** Our settlement id (tr), so the payment can be matched later. */
  ref?: string
}

// UPI apps are strict about encoding: spaces must be %20, not '+'.
const enc = (v: string) => encodeURIComponent(v)

function query(p: UpiPayment): string {
  return [
    `pa=${enc(p.upiId.trim())}`,
    `pn=${enc(p.name)}`,
    p.amount ? `am=${toRupeeString(p.amount)}` : null,
    'cu=INR',
    `tn=${enc(p.note.slice(0, 50))}`,
    p.ref ? `tr=${enc(p.ref)}` : null,
  ]
    .filter(Boolean)
    .join('&')
}

/** upi://pay?... : opens the system app chooser; also the QR code content. */
export function upiLink(p: UpiPayment): string {
  return `upi://pay?${query(p)}`
}

/**
 * Android intent URL that opens one app directly. If the app is missing,
 * Chrome goes to `fallbackUrl` (back to the settle page).
 */
export function androidIntentUrl(p: UpiPayment, app: UpiAppId, fallbackUrl: string): string {
  const pkg = upiApp(app)!.androidPackage
  return `intent://pay?${query(p)}#Intent;scheme=upi;package=${pkg};S.browser_fallback_url=${enc(fallbackUrl)};end`
}

export type Platform = 'android' | 'ios' | 'other'

export function detectPlatform(userAgent: string): Platform {
  if (/android/i.test(userAgent)) return 'android'
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios'
  return 'other'
}
