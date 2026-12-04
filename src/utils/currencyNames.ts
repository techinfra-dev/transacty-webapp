const CURRENCY_SYMBOLS: Record<string, string> = {
  BDT: '৳',
  BRL: 'R$',
  INR: '₹',
  NGN: '₦',
  CAD: 'CA$',
  KES: 'KSh',
  VND: '₫',
  USD: '$',
  USDT: '₮',
  USDC: '$',
  PYUSD: '$',
  'PYUSD-USDC': '$',
  EUR: '€',
  GBP: '£',
}

const CURRENCY_FULL_NAMES: Record<string, string> = {
  BDT: 'Bangladeshi Taka',
  BRL: 'Brazilian Real',
  INR: 'Indian Rupee',
  NGN: 'Nigerian Naira',
  USD: 'US Dollar',
  USDT: 'Tether',
  USDC: 'USD Coin',
  PYUSD: 'PayPal USD',
  'PYUSD-USDC': 'PayPal USD (USDC)',
  EUR: 'Euro',
  GBP: 'British Pound',
  AUD: 'Australian Dollar',
  CAD: 'Canadian Dollar',
  KES: 'Kenyan Shilling',
  VND: 'Vietnamese Dong',
  SGD: 'Singapore Dollar',
  AED: 'UAE Dirham',
  SAR: 'Saudi Riyal',
  PKR: 'Pakistani Rupee',
  LKR: 'Sri Lankan Rupee',
  NPR: 'Nepalese Rupee',
  MYR: 'Malaysian Ringgit',
  THB: 'Thai Baht',
  PHP: 'Philippine Peso',
  IDR: 'Indonesian Rupiah',
  JPY: 'Japanese Yen',
  CNY: 'Chinese Yuan',
  HKD: 'Hong Kong Dollar',
}

/**
 * Currencies with no minor unit. Formatting these with 2 decimals shows an
 * amount 100x off and produces values the rail will reject.
 */
const ZERO_DECIMAL_CURRENCIES = new Set(['VND', 'JPY', 'KRW'])

/** Number of decimal places to display for a currency. */
export function getCurrencyDecimals(code: string) {
  return ZERO_DECIMAL_CURRENCIES.has(code.trim().toUpperCase()) ? 0 : 2
}

let displayNames: Intl.DisplayNames | undefined

function intlCurrencyName(code: string): string | undefined {
  try {
    displayNames ??= new Intl.DisplayNames(['en'], { type: 'currency' })
    const name = displayNames.of(code)
    if (name && name !== code) {
      return name
    }
  } catch {
    /* Intl not available or invalid code */
  }
  return undefined
}

function intlCurrencySymbol(code: string): string | undefined {
  try {
    const symbol = new Intl.NumberFormat('en', {
      style: 'currency',
      currency: code,
      currencyDisplay: 'narrowSymbol',
    })
      .formatToParts(0)
      .find((part) => part.type === 'currency')?.value
    if (symbol && symbol !== code) {
      return symbol
    }
  } catch {
    /* Intl not available or invalid code */
  }
  return undefined
}

/** Currency symbol when defined (e.g. BDT → ৳). Unknown ISO codes use Intl. */
export function getCurrencySymbol(code: string): string | undefined {
  const normalized = code.trim().toUpperCase()
  if (!normalized) return undefined
  return CURRENCY_SYMBOLS[normalized] ?? intlCurrencySymbol(normalized)
}

/** Settlement list for market cards (e.g. INR, USDT → ₹, $). */
export function formatSettlementCurrenciesLabel(currencies: string[]) {
  return currencies
    .map((code) => {
      const normalized = code.trim().toUpperCase()
      return getCurrencySymbol(normalized) ?? normalized
    })
    .join(', ')
}

/** Icon glyph for a market row — prefers $ for dollar-pegged settlement currencies. */
export function getMarketSettlementIcon(currencies: string[]) {
  const dollarCode = currencies.find((code) => {
    const normalized = code.trim().toUpperCase()
    return normalized === 'USDT' || normalized === 'USDC' || normalized === 'USD' || normalized === 'PYUSD' || normalized === 'PYUSD-USDC' || normalized.startsWith('PYUSD')
  })
  if (dollarCode) {
    return getCurrencySymbol(dollarCode) ?? '$'
  }
  const first = currencies[0]?.trim().toUpperCase() ?? ''
  return getCurrencySymbol(first) ?? first.slice(0, 1)
}

/** Full currency name for UI labels (e.g. BDT → Bangladeshi Taka). */
export function getCurrencyFullName(code: string): string {
  const normalized = code.trim().toUpperCase()
  if (!normalized) {
    return ''
  }
  return (
    CURRENCY_FULL_NAMES[normalized] ??
    intlCurrencyName(normalized) ??
    normalized
  )
}
