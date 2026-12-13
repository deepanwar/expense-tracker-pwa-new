import { describe, expect, it } from 'vitest'
import { androidIntentUrl, detectPlatform, isValidUpiId, upiLink } from './upi'

const pay = { upiId: 'rahul@okaxis', name: 'Rahul Sharma', amount: 60050, note: 'Flat settle up', ref: 'abc-123' }

describe('upi', () => {
  it('builds the upi://pay link with rupees to 2dp and %20 spaces', () => {
    expect(upiLink(pay)).toBe('upi://pay?pa=rahul%40okaxis&pn=Rahul%20Sharma&am=600.50&cu=INR&tn=Flat%20settle%20up&tr=abc-123')
    expect(upiLink({ ...pay, amount: 100 })).toContain('am=1.00&')
    // A "pay me" QR: the payer types the amount.
    expect(upiLink({ upiId: 'me@ybl', name: 'Me', note: 'Flat' })).toBe('upi://pay?pa=me%40ybl&pn=Me&cu=INR&tn=Flat')
  })

  it('builds an Android intent URL for one app, with a fallback back to the app', () => {
    const url = androidIntentUrl(pay, 'phonepe', 'https://app.example/settle?x=1')
    expect(url.startsWith('intent://pay?pa=rahul%40okaxis&')).toBe(true)
    expect(url).toContain('#Intent;scheme=upi;package=com.phonepe.app;')
    expect(url).toContain('S.browser_fallback_url=https%3A%2F%2Fapp.example%2Fsettle%3Fx%3D1;end')
  })

  it('validates UPI IDs', () => {
    expect(isValidUpiId('rahul@okaxis')).toBe(true)
    expect(isValidUpiId('9876543210@ybl')).toBe(true)
    expect(isValidUpiId(' first.last-1@oksbi ')).toBe(true)
    expect(isValidUpiId('rahul')).toBe(false)
    expect(isValidUpiId('rahul@')).toBe(false)
    expect(isValidUpiId('a b@okaxis')).toBe(false)
  })

  it('detects the platform', () => {
    expect(detectPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8)')).toBe('android')
    expect(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('ios')
    expect(detectPlatform('Mozilla/5.0 (X11; Linux x86_64)')).toBe('other')
  })
})
