import { z } from 'zod'
import { PAYOUT_PIN_PATTERN } from './payoutPinSchemas.ts'
import { payoutEnvironmentSchema } from './payoutsSchemas.ts'

const amountPattern = /^\d+(\.\d{1,2})?$/

export const keStablecoinCurrencySchema = z.enum(['USDT', 'USDC'])
export const keStablecoinChainSchema = z.enum(['tron', 'ethereum'])

export const createKeStablecoinQuotePayloadSchema = z.object({
  amount: z
    .string()
    .min(1, 'Amount is required.')
    .regex(amountPattern, 'Amount must be a valid number with up to 2 decimals.'),
  currency: keStablecoinCurrencySchema,
})

export const keStablecoinQuoteSchema = z
  .object({
    quoteId: z.string().min(1),
    pair: z.string().optional(),
    sourceAmount: z.string().optional(),
    destinationAmount: z.string().optional(),
    rate: z.string().nullable().optional(),
    expiresAt: z.string().nullable().optional(),
    currency: keStablecoinCurrencySchema.or(z.string()).optional(),
  })
  .passthrough()

export const createKeStablecoinPayoutPayloadSchema = z.object({
  quoteId: z.string().trim().min(1, 'Get a fresh quote before confirming.'),
  destination: z.object({
    currency: keStablecoinCurrencySchema,
    recipientAddress: z
      .string()
      .trim()
      .min(8, 'Enter the destination wallet address.'),
    chain: keStablecoinChainSchema.optional(),
  }),
  beneficiary: z.object({
    accountHolderName: z
      .string()
      .trim()
      .min(1, 'Beneficiary name is required.'),
  }),
  narration: z.string().trim().min(1).optional(),
  pin: z.string().regex(PAYOUT_PIN_PATTERN).optional(),
  environment: payoutEnvironmentSchema.optional(),
})

export const keStablecoinPayoutInstanceSchema = z
  .object({
    transactionId: z.string().min(1),
    status: z.string().optional(),
    withdrawalStatus: z.string().nullable().optional(),
    amount: z.string().optional(),
    currency: z.string().optional(),
    destinationCurrency: z.string().optional(),
    destinationAmountGross: z.string().nullable().optional(),
    destinationAmountNet: z.string().nullable().optional(),
    feeAmount: z.string().nullable().optional(),
    feeCurrency: z.string().nullable().optional(),
    netAmount: z.string().nullable().optional(),
    debitAmount: z.string().nullable().optional(),
    feeBreakdown: z.unknown().optional(),
    needsManualReview: z.boolean().optional(),
    environment: payoutEnvironmentSchema.optional(),
  })
  .passthrough()

export type KeStablecoinCurrency = z.infer<typeof keStablecoinCurrencySchema>
export type KeStablecoinChain = z.infer<typeof keStablecoinChainSchema>
export type CreateKeStablecoinQuotePayload = z.infer<
  typeof createKeStablecoinQuotePayloadSchema
>
export type KeStablecoinQuote = z.infer<typeof keStablecoinQuoteSchema>
export type CreateKeStablecoinPayoutPayload = z.infer<
  typeof createKeStablecoinPayoutPayloadSchema
>
export type KeStablecoinPayoutInstance = z.infer<
  typeof keStablecoinPayoutInstanceSchema
>

export function defaultChainForStablecoin(
  currency: KeStablecoinCurrency,
): KeStablecoinChain {
  return currency === 'USDC' ? 'ethereum' : 'tron'
}

/**
 * The chain is fixed per coin (FRONTEND_KE_PORTAL §4b): USDT goes out on TRON
 * (TRC20) and USDC on Ethereum (ERC20). The portal never offers a choice.
 */
export function stablecoinNetworkLabel(currency: KeStablecoinCurrency) {
  return currency === 'USDC' ? 'Ethereum (ERC20)' : 'TRON (TRC20)'
}

/** Smallest amount the recipient can receive, after fees, in the stablecoin. */
export const KE_STABLECOIN_MIN_RECEIVED = 11

/**
 * Roughly how much stablecoin worth of KES has to be sent so that at least
 * KE_STABLECOIN_MIN_RECEIVED arrives after fees (USDC fees on Ethereum are higher).
 */
export const KE_STABLECOIN_APPROX_MIN_SEND: Record<KeStablecoinCurrency, number> = {
  USDT: 13.5,
  USDC: 17.5,
}

const ADDRESS_RULES: Record<
  KeStablecoinCurrency,
  { prefix: string; length: number; charset: RegExp; full: RegExp; network: string }
> = {
  // TRON: base58check, starts with T, 34 characters.
  USDT: {
    prefix: 'T',
    length: 34,
    charset: /^[1-9A-HJ-NP-Za-km-z]*$/,
    full: /^T[1-9A-HJ-NP-Za-km-z]{33}$/,
    network: 'TRON',
  },
  // Ethereum: 0x followed by 40 hex characters.
  USDC: {
    prefix: '0x',
    length: 42,
    charset: /^(0x)?[0-9a-fA-F]*$/,
    full: /^0x[0-9a-fA-F]{40}$/,
    network: 'Ethereum',
  },
}

export type StablecoinAddressCheck =
  | { state: 'empty'; message: string }
  | { state: 'partial'; message: string }
  | { state: 'invalid'; message: string }
  | { state: 'valid'; message: string }

/** Live check for the recipient address as the merchant types it. */
export function checkStablecoinAddress(
  currency: KeStablecoinCurrency,
  rawAddress: string,
): StablecoinAddressCheck {
  const rule = ADDRESS_RULES[currency]
  const address = rawAddress.trim()
  const expected = `${rule.network} address: starts with ${rule.prefix}, ${rule.length} characters.`
  if (!address) {
    return { state: 'empty', message: expected }
  }
  if (rule.full.test(address)) {
    return { state: 'valid', message: `Valid ${rule.network} address.` }
  }
  const typedPrefix = address.slice(0, rule.prefix.length)
  const prefixOk = rule.prefix.startsWith(typedPrefix)
  if (!prefixOk) {
    return {
      state: 'invalid',
      message: `${rule.network} addresses start with ${rule.prefix}. Check this is a ${currency} address on ${rule.network}.`,
    }
  }
  if (!rule.charset.test(address)) {
    return {
      state: 'invalid',
      message:
        currency === 'USDT'
          ? 'TRON addresses only use letters and numbers (no 0, O, I or l).'
          : 'Ethereum addresses only use 0–9 and a–f after 0x.',
    }
  }
  if (address.length > rule.length) {
    return {
      state: 'invalid',
      message: `Too long: ${rule.network} addresses are ${rule.length} characters (this is ${address.length}).`,
    }
  }
  return {
    state: 'partial',
    message: `${address.length} of ${rule.length} characters.`,
  }
}

/** Approximate on-chain send fee taken from the stablecoin amount. */
export const KE_STABLECOIN_APPROX_NETWORK_FEE: Record<KeStablecoinCurrency, number> = {
  USDT: 2.5,
  USDC: 6.5,
}

/**
 * What the recipient actually gets: the quote's destination amount is before
 * the on-chain send fee. Shared so the quote card and the summary can never
 * show different numbers.
 */
export function getApproxReceivedAmount(
  destinationAmount: string | null | undefined,
  currency: KeStablecoinCurrency,
): number | null {
  // Number(null) and Number('') are both 0, which would render a confident
  // "0.00" before the first quote arrives. Reject the absent cases first.
  if (destinationAmount === null || destinationAmount === undefined) {
    return null
  }
  const trimmed = String(destinationAmount).trim()
  if (!trimmed) {
    return null
  }
  const gross = Number(trimmed)
  if (!Number.isFinite(gross)) {
    return null
  }
  return Math.max(0, gross - KE_STABLECOIN_APPROX_NETWORK_FEE[currency])
}

/** Grouped coin amount, e.g. "48.21". */
export function formatStablecoinAmount(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === '') return '—'
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return String(value)
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  })
}

/** React Query key prefix for live KES → stablecoin quotes. */
export const KE_STABLECOIN_QUOTE_QUERY_KEY = ['ke-stablecoin-quote'] as const
