import { z } from 'zod'
import { portalEnvironmentSchema } from './transactionsSchemas.ts'

export const reconciliationRowSchema = z.object({
  transactionId: z.string(),
  type: z.string(),
  status: z.string(),
  amount: z.string(),
  paidAmount: z.string().nullable().optional(),
  currency: z.string(),
  rail: z.string().optional(),
  railLabel: z.string().optional(),
  platformOrderId: z.string().nullable().optional(),
  createdAt: z.string().optional(),
  completedAt: z.string().nullable().optional(),
  /** `createdAt` / `completedAt` in the merchant's zone. */
  createdAtLocal: z.string().nullable().optional(),
  completedAtLocal: z.string().nullable().optional(),
  /**
   * Fees charged for this transaction in the period (transaction fee + network
   * fee, less network-fee refunds). Null when it had no money movement in the
   * period, which is also why the balances can be null on pending/failed rows.
   */
  fee: z.string().nullable().optional(),
  /** Pay-in: credited − fee. Payout: amount + fee (total cost). */
  netAmount: z.string().nullable().optional(),
  balanceBefore: z.string().nullable().optional(),
  balanceAfter: z.string().nullable().optional(),
})

export const reconciliationVolumeByCurrencySchema = z.object({
  currency: z.string(),
  amount: z.string(),
})

export const reconciliationSummarySchema = z.object({
  totalTransactions: z.number().optional(),
  payinCount: z.number().optional(),
  payoutCount: z.number().optional(),
  successCount: z.number().optional(),
  failedCount: z.number().optional(),
  pendingCount: z.number().optional(),
  payinVolumeByCurrency: z.array(reconciliationVolumeByCurrencySchema).optional(),
  payoutVolumeByCurrency: z.array(reconciliationVolumeByCurrencySchema).optional(),
  feesByCurrency: z.array(reconciliationVolumeByCurrencySchema).optional(),
  openingBalanceByCurrency: z
    .array(reconciliationVolumeByCurrencySchema)
    .optional(),
  closingBalanceByCurrency: z
    .array(reconciliationVolumeByCurrencySchema)
    .optional(),
})

export const reconciliationReportResponseSchema = z.object({
  merchantId: z.string().optional(),
  environment: portalEnvironmentSchema.optional(),
  /** IANA zone the range and `*Local` fields are in. */
  timezone: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  fromLocal: z.string().optional(),
  toLocal: z.string().optional(),
  summary: reconciliationSummarySchema.optional(),
  rows: z.array(reconciliationRowSchema),
  total: z.number().optional(),
  limit: z.number().optional(),
  offset: z.number().optional(),
})

export type ReconciliationRow = z.infer<typeof reconciliationRowSchema>
export type ReconciliationVolumeByCurrency = z.infer<
  typeof reconciliationVolumeByCurrencySchema
>
export type ReconciliationSummary = z.infer<typeof reconciliationSummarySchema>
export type ReconciliationReportResponse = z.infer<
  typeof reconciliationReportResponseSchema
>
