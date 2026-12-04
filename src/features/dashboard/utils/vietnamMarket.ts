/**
 * Vietnam (VND) market.
 *
 * VND is a zero-decimal currency: amounts are whole dong everywhere — inputs,
 * validation and display. Never format or submit a VND amount with decimals.
 */

export const VIETNAM_MARKET_KEY = 'vietnam'
export const VIETNAM_PAYOUT_CURRENCY = 'VND'

export const VIETNAM_MARKET_SUMMARY =
  'Collect VND over bank virtual account, MoMo or VietQR, and pay out to MoMo e-wallets.'

/** Per-transaction limits, also returned by the wallet endpoints as `limits`. */
export const VIETNAM_MIN_AMOUNT = 10_000
export const VIETNAM_MAX_AMOUNT = 100_000_000

/** Pay-in methods. `BankVA` returns a redirect URL; the rest return a QR. */
export const VIETNAM_PAYIN_METHODS = [
  { value: 'BankVA', label: 'Bank virtual account' },
  { value: 'Momo', label: 'MoMo' },
  { value: 'ACBVietQR', label: 'VietQR – ACB' },
  { value: 'TechcomVietQR', label: 'VietQR – Techcombank' },
] as const

export type VietnamPayinMethod = (typeof VIETNAM_PAYIN_METHODS)[number]['value']

/** Methods whose `paymentInfo` carries a `qrCode` rather than a `redirectUrl`. */
const QR_METHODS = new Set<string>(['Momo', 'ACBVietQR', 'TechcomVietQR'])

export function isVietnamQrMethod(method: string | null | undefined) {
  return QR_METHODS.has((method ?? '').trim())
}

/**
 * Payout destinations. Only MoMo for now — bank accounts come later, once the
 * provider's Vietnam bank list is published. Do not offer banks yet.
 */
export const VIETNAM_PAYOUT_ORG = {
  orgId: 'MOMO',
  orgCode: 'MOMO',
  orgName: 'MOMO',
} as const

export function isVietnamMarket(market: string | null | undefined) {
  return (market ?? '').trim().toLowerCase() === VIETNAM_MARKET_KEY
}

export function isVietnamWallet(
  wallet:
    | {
        currency?: string | null
        market?: string | null
        region?: string | null
      }
    | null
    | undefined,
) {
  if (!wallet) {
    return false
  }
  const market = (wallet.market ?? wallet.region ?? '').trim().toLowerCase()
  return (
    isVietnamMarket(market) ||
    (wallet.currency ?? '').trim().toUpperCase() === VIETNAM_PAYOUT_CURRENCY
  )
}

/** Strips anything that is not a digit — VND takes no decimals or separators. */
export function sanitizeVndAmount(raw: string) {
  return raw.replace(/\D/g, '')
}

export function isValidVndAmount(raw: string) {
  // Deliberately strict rather than sanitizing: stripping the separator from
  // "150000.50" would silently submit 15,000,050 VND.
  const trimmed = raw.trim()
  if (!/^[0-9]+$/.test(trimmed)) {
    return false
  }
  const value = Number(trimmed)
  return (
    Number.isSafeInteger(value) &&
    value >= VIETNAM_MIN_AMOUNT &&
    value <= VIETNAM_MAX_AMOUNT
  )
}

/** Grouped whole-dong display, e.g. 150000 -> "150,000". */
export function formatVndAmount(raw: string | number) {
  const value =
    typeof raw === 'number' ? raw : Number(sanitizeVndAmount(String(raw)))
  if (!Number.isFinite(value)) {
    return '—'
  }
  return value.toLocaleString('en-US', { maximumFractionDigits: 0 })
}

/** Accept 0901234567 or +84901234567; MoMo expects the local 0… form. */
export function normalizeVietnamMsisdn(raw: string) {
  const digits = raw.replace(/\D/g, '')
  if (digits.startsWith('84') && digits.length >= 11) {
    return `0${digits.slice(2)}`
  }
  if (digits.startsWith('0')) {
    return digits
  }
  if (digits.length === 9) {
    return `0${digits}`
  }
  return digits
}

export function isValidVietnamMsisdn(raw: string) {
  return /^0\d{9}$/.test(normalizeVietnamMsisdn(raw))
}
