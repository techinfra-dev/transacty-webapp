import { stripInternalProviderNames } from '../../../../utils/stripProviderNames.ts'
import { formatWalletMoney } from '../../utils/walletFormatters.ts'
import type {
  TransactionItem,
  TransactionStatus,
} from '../../services/transactionsSchemas.ts'
import { merchantTimeZoneOption } from '../../../../utils/merchantDateFormat.ts'

const RAIL_CURRENCY: Record<string, string> = {
  india: 'INR',
  bangladesh: 'BDT',
  europe: 'EUR',
  brazil: 'BRL',
  nigeria: 'NGN',
  canada: 'CAD',
  kenya: 'KES',
  vietnam: 'VND',
  pyusd: 'PYUSD',
}

/** Prefer API currency; fall back to rail default when currency is omitted. */
export function getTransactionCurrency(
  transaction: Pick<TransactionItem, 'rail' | 'currency'>,
) {
  const code = transaction.currency?.trim().toUpperCase()
  if (code) {
    return code
  }

  const rail = transaction.rail?.trim().toLowerCase()
  if (rail && RAIL_CURRENCY[rail]) {
    return RAIL_CURRENCY[rail]
  }

  return ''
}

export function getStatusClassName(status: TransactionStatus) {
  if (status === 'success') {
    return 'bg-[#9FBA9A] text-black'
  }
  if (status === 'pending') {
    return 'bg-amber-100 text-amber-700'
  }
  return 'bg-[#E39E9C] text-black'
}

/** Ledger-style pills for dashboard recent transactions table */
export function getLedgerStatusPillClass(status: TransactionStatus) {
  if (status === 'success') return 'dashboard-pill dashboard-pill-succ'
  if (status === 'pending') return 'dashboard-pill dashboard-pill-pend'
  return 'dashboard-pill dashboard-pill-fail'
}

export function toTitleCase(value: string) {
  return value
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}

export function getTransactionMethodLabel(
  transaction: Pick<TransactionItem, 'type' | 'railLabel' | 'rail'> & {
    metadata?: Record<string, unknown> | null
  },
) {
  const product = readTyltProduct(transaction.metadata)
  if (product) {
    return (
      TYLT_PRODUCT_LABELS[product] ??
      (stripInternalProviderNames(toTitleCase(product.replace(/[-_]+/g, ' '))) ||
        'Payment')
    )
  }
  const label = transaction.railLabel?.trim()
  if (label) {
    return label
  }
  const rail = transaction.rail?.trim()
  if (rail) {
    return toTitleCase(rail)
  }
  return toTitleCase(transaction.type)
}

const TYLT_PRODUCT_LABELS: Record<string, string> = {
  h2h_upi: 'India UPI pay-in',
  cpg_payin: 'India CPG pay-in',
  cpg_payout: 'India CPG payout',
  eur_payin: 'Europe pay-in',
  eur_payout: 'Europe payout',
  'tekko-pyusd-payin': 'PYUSD pay-in',
  tekko_pyusd_payin: 'PYUSD pay-in',
  'tekko-ngn-va': 'Nigeria NGN virtual account',
  tekko_ngn_va: 'Nigeria NGN virtual account',
  'tekko-ngn-payout': 'Nigeria NGN payout',
  tekko_ngn_payout: 'Nigeria NGN payout',
  'tekko-ngn-collect': 'Nigeria NGN collect (legacy)',
  tekko_ngn_collect: 'Nigeria NGN collect (legacy)',
  'tekko-cad-payout': 'Canada CAD payout',
  tekko_cad_payout: 'Canada CAD payout',
  'tekko-ke-collect': 'Kenya KES M-Pesa collect',
  tekko_ke_collect: 'Kenya KES M-Pesa collect',
  'tekko-ke-payout': 'Kenya KES M-Pesa payout',
  tekko_ke_payout: 'Kenya KES M-Pesa payout',
  'tekko-ke-stablecoin-payout': 'Kenya KES → stablecoin payout',
  tekko_ke_stablecoin_payout: 'Kenya KES → stablecoin payout',
}

function readTyltProduct(metadata: Record<string, unknown> | null | undefined) {
  if (!metadata) {
    return null
  }
  const value = metadata.tyltProduct
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

export function isIndiaDisputeTransaction(
  transaction: Pick<TransactionItem, 'rail'> & {
    metadata?: Record<string, unknown> | null
  },
) {
  const rail = transaction.rail?.trim().toLowerCase()
  if (rail !== 'india') {
    return false
  }
  const metadata = transaction.metadata
  if (!metadata) {
    return false
  }
  if (metadata.disputeState != null && String(metadata.disputeState).trim()) {
    return true
  }
  const payinSnapshot = metadata.payinSnapshot
  if (payinSnapshot && typeof payinSnapshot === 'object') {
    const tradeEventId = (payinSnapshot as Record<string, unknown>).tradeEventId
    if (tradeEventId === 5 || tradeEventId === '5') {
      return true
    }
  }
  return false
}

export function formatTransactionMoney(amountText: string, currency: string) {
  const code = currency.trim().toUpperCase() || 'BDT'
  return formatWalletMoney(code, amountText)
}

export function formatTransactionDateParts(
  isoDate: string,
  options?: { includeSeconds?: boolean },
) {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return { date: isoDate, time: '' }
  }
  return {
    date: date.toLocaleDateString('en-US', {
      ...merchantTimeZoneOption(),
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    time: date
      .toLocaleTimeString('en-US', {
        ...merchantTimeZoneOption(),
        hour: 'numeric',
        minute: '2-digit',
        ...(options?.includeSeconds ? { second: '2-digit' } : {}),
      })
      .replace(/ ([AP]M)$/i, '\u00A0$1'),
  }
}

export function formatTransactionDate(isoDate: string) {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return isoDate
  }
  const dateStr = date.toLocaleDateString('en-US', {
    ...merchantTimeZoneOption(),
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  const timeStr = date
    .toLocaleTimeString('en-US', {
      ...merchantTimeZoneOption(),
      hour: '2-digit',
      minute: '2-digit',
    })
    .replace(/ ([AP]M)$/i, '\u00A0$1')
  return `${dateStr}\u00A0${timeStr}`
}
