import type { BeneficiaryAccountInfo, CardHolderInfo } from '../../services/payoutsSchemas.ts'
import type { PayoutFormPayload } from '../../services/payoutFormTypes.ts'
import type { BrPayoutFormPayload } from '../../services/brPayoutFormTypes.ts'
import type { BalanceWalletItem } from '../../services/balanceSchemas.ts'
import type { EurPayoutFormPayload } from '../../services/eurPayoutFormTypes.ts'
import type { CpgPayoutFormPayload } from '../../services/cpgPayoutFormTypes.ts'
import type { NgnPayoutFormPayload } from '../../services/ngnPayoutSchemas.ts'
import type { CadPayoutFormPayload } from '../../services/cadPayoutSchemas.ts'
import type { KePayoutFormPayload } from '../../services/kePayoutSchemas.ts'
import type { VnPayoutFormPayload } from '../../services/vnPayoutSchemas.ts'
import {
  initialNuvionPayoutPayload,
  type NuvionPayoutFormPayload,
} from '../../services/nuvionPayoutSchemas.ts'
import type { EurPayoutUserDetails } from '../../services/eurPayoutSchemas.ts'
import { isBangladeshRailPausedForWallet } from '../../utils/bangladeshRailPause.ts'
import {
  VIETNAM_MAX_AMOUNT,
  VIETNAM_MIN_AMOUNT,
  VIETNAM_PAYOUT_CURRENCY,
  VIETNAM_PAYOUT_ORG,
  isVietnamMarket,
} from '../../utils/vietnamMarket.ts'
import {
  isNuvionPayoutCurrency,
  NUVION_MAXIMUM_PAYOUT_AMOUNT,
  NUVION_MINIMUM_PAYOUT_AMOUNT,
} from '../../utils/nuvionMarket.ts'
import { isMarketVisible } from '../../utils/marketVisibility.ts'
import { getWalletMarket, isVisibleCurrency } from '../../utils/balanceWalletUtils.ts'

export const payoutStepItems = [
  { id: 1, label: 'Wallet' },
  { id: 2, label: 'Amount' },
  { id: 3, label: 'Beneficiary' },
  { id: 4, label: 'Sender' },
] as const

export const payoutMethodOptions = ['BKASH', 'NAGAD', 'UPAY'] as const
export const minimumPayoutAmount = 200
export const maximumPixPayoutAmount = 15_000
export const minimumPixPayoutAmount = 10
export const maximumPixPayinAmount = 15_000
export const minimumPixPayinAmount = 10
export const minimumEurPayoutAmount = 1
export const minimumCpgPayoutAmount = 1
export const minimumNgnPayoutAmount = 500
export const maximumNgnPayoutAmount = 5_000_000
export const EUR_PAYOUT_FIAT_CURRENCY = 'EUR'
export const EUR_PAYOUT_SETTLEMENT_CURRENCY = 'USDC'
export const INDIA_PAYOUT_SETTLEMENT_CURRENCY = 'USDT'
export const BRAZIL_PAYOUT_CURRENCY = 'BRL'
export const NIGERIA_PAYOUT_CURRENCY = 'NGN'
export const CANADA_PAYOUT_CURRENCY = 'CAD'
export const minimumCadPayoutAmount = 1
export const maximumCadPayoutAmount = 50_000
export const VIETNAM_PAYOUT_CURRENCY_CODE = VIETNAM_PAYOUT_CURRENCY
export const minimumVndPayoutAmount = VIETNAM_MIN_AMOUNT
export const maximumVndPayoutAmount = VIETNAM_MAX_AMOUNT
export const KENYA_PAYOUT_CURRENCY = 'KES'
export const minimumKesPayoutAmount = 20
export const maximumKesPayoutAmount = 250_000
export const minimumNuvionPayoutAmount = NUVION_MINIMUM_PAYOUT_AMOUNT
export const maximumNuvionPayoutAmount = NUVION_MAXIMUM_PAYOUT_AMOUNT

export type PayoutRail =
  | 'bdt'
  | 'eur'
  | 'cpg'
  | 'pix'
  | 'ngn'
  | 'cad'
  | 'kes'
  | 'vnd'
  | 'nuvion'

/** Bangladesh BDT payouts via POST /portal/me/payouts. */
export const PAYOUT_SUPPORTED_CURRENCY = 'BDT'

export const cpgNetworkOptions = [
  { label: 'TRON (TRX)', value: 'TRX' },
  { label: 'Ethereum (ETH)', value: 'ETH' },
  { label: 'BNB Smart Chain (BSC)', value: 'BSC' },
  { label: 'Polygon (MATIC)', value: 'MATIC' },
] as const

export const cpgNetworkDropdownOptions = [
  { label: 'Select network', value: '' },
  ...cpgNetworkOptions.map((option) => ({
    label: option.label,
    value: option.value,
  })),
]

export function getPayoutRailForWallet(
  wallet: Pick<BalanceWalletItem, 'currency' | 'market' | 'region'>,
): PayoutRail | null {
  const code = wallet.currency.trim().toUpperCase()
  if (
    !isVisibleCurrency(code) ||
    !isMarketVisible(wallet.market) ||
    !isMarketVisible(wallet.region)
  ) {
    return null
  }
  const market = getWalletMarket(wallet) ?? ''
  if (code === PAYOUT_SUPPORTED_CURRENCY) {
    return 'bdt'
  }
  if (code === BRAZIL_PAYOUT_CURRENCY && market === 'brazil') {
    return 'pix'
  }
  if (code === NIGERIA_PAYOUT_CURRENCY) {
    return 'ngn'
  }
  if (code === CANADA_PAYOUT_CURRENCY) {
    return 'cad'
  }
  if (code === KENYA_PAYOUT_CURRENCY || market === 'kenya') {
    return 'kes'
  }
  if (code === VIETNAM_PAYOUT_CURRENCY || isVietnamMarket(market)) {
    return 'vnd'
  }
  // Nuvion own-currency payouts (CAD stays Tekko; KES momo stays Tekko KE).
  if (isNuvionPayoutCurrency(code) && code !== KENYA_PAYOUT_CURRENCY) {
    return 'nuvion'
  }
  if (code === EUR_PAYOUT_SETTLEMENT_CURRENCY) {
    return market === 'europe' ? 'eur' : null
  }
  if (code === INDIA_PAYOUT_SETTLEMENT_CURRENCY) {
    return market === 'india' ? 'cpg' : null
  }
  return null
}

export function isPayoutSupportedWallet(
  wallet: Pick<BalanceWalletItem, 'currency' | 'market' | 'region'>,
) {
  if (isBangladeshRailPausedForWallet(wallet)) {
    return false
  }
  return getPayoutRailForWallet(wallet) !== null
}

/** @deprecated Use isPayoutSupportedWallet(wallet) instead. */
export function isPayoutSupportedCurrency(currency: string) {
  const code = currency.trim().toUpperCase()
  return (
    code === PAYOUT_SUPPORTED_CURRENCY ||
    code === BRAZIL_PAYOUT_CURRENCY ||
    code === NIGERIA_PAYOUT_CURRENCY ||
    code === CANADA_PAYOUT_CURRENCY ||
    code === KENYA_PAYOUT_CURRENCY ||
    code === VIETNAM_PAYOUT_CURRENCY ||
    isNuvionPayoutCurrency(code) ||
    code === EUR_PAYOUT_SETTLEMENT_CURRENCY
  )
}

export function getPayoutReturnUrl() {
  if (typeof window === 'undefined') {
    return 'https://localhost/dashboard/payouts'
  }
  return `${window.location.origin}/dashboard/payouts`
}

export function getDefaultMerchantUrl() {
  if (typeof window === 'undefined') {
    return 'https://localhost'
  }
  return window.location.origin
}

const initialBeneficiaryAccountInfo: BeneficiaryAccountInfo = {
  number: '',
  holderName: '',
  orgName: '',
  orgCode: '',
  orgId: '',
}

const initialCardHolderInfo: CardHolderInfo = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
}

const initialEurUserDetails: EurPayoutUserDetails = {
  firstName: '',
  lastName: '',
  email: '',
  country: '',
  dob: '',
}

export const initialPayoutPayload: PayoutFormPayload = {
  amount: '',
  benificiaryAccountInfo: initialBeneficiaryAccountInfo,
  confirmAccountNumber: '',
  cardHolderInfo: initialCardHolderInfo,
}

export const initialEurPayoutPayload: EurPayoutFormPayload = {
  amount: '',
  iban: '',
  userDetails: initialEurUserDetails,
  autoMerchantApproval: 1,
}

export const initialCpgPayoutPayload: CpgPayoutFormPayload = {
  amount: '',
  networkSymbol: '',
  destinationAddress: '',
  beneficiaryName: '',
}

export const initialBrPayoutPayload: BrPayoutFormPayload = {
  amount: '',
  benificiaryAccountInfo: initialBeneficiaryAccountInfo,
  confirmAccountNumber: '',
  cardHolderInfo: initialCardHolderInfo,
}

export const initialNgnPayoutPayload: NgnPayoutFormPayload = {
  amount: '',
  bankCode: '',
  bankName: '',
  accountNumber: '',
  confirmAccountNumber: '',
  accountName: '',
  merchantReference: '',
  description: '',
}

export const initialKePayoutPayload: KePayoutFormPayload = {
  amount: '',
  // Kenya settlement is stablecoin-only for now (M-Pesa and bank are hidden).
  channel: 'stablecoin',
  accountNumber: '',
  confirmAccountNumber: '',
  accountName: '',
  description: '',
  merchantReference: '',
  stablecoinCurrency: 'USDT',
  recipientAddress: '',
  chain: '',
}

export const initialVnPayoutPayload: VnPayoutFormPayload = {
  amount: '',
  benificiaryAccountInfo: {
    number: '',
    holderName: '',
    personalId: '',
    ...VIETNAM_PAYOUT_ORG,
  },
  confirmAccountNumber: '',
  cardHolderInfo: initialCardHolderInfo,
}

export const emptyNuvionPayoutPayload: NuvionPayoutFormPayload =
  initialNuvionPayoutPayload()

export const initialCadPayoutPayload: CadPayoutFormPayload = {
  amount: '',
  merchantReference: '',
  description: '',
  rail: 'bank',
  bank: {
    institutionIdentifier: '',
    institutionNumber: '',
    transitNumber: '',
    accountNumber: '',
    accountName: '',
  },
  interac: {
    email: '',
    name: '',
    securityQuestion: '',
    securityAnswer: '',
  },
  bill: {
    billerId: '',
    billerName: '',
    accountNumber: '',
  },
}
