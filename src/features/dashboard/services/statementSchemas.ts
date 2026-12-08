import { z } from 'zod'
import { portalEnvironmentSchema } from './transactionsSchemas.ts'

/**
 * Account statement: every money movement on the merchant's wallet.
 *
 * Each line has exactly one of `credit`, `debit` or `fee` set, and
 * `balanceAfter = balanceBefore + credit − debit − fee`. Per account,
 * `openingBalance + totalCredits − totalDebits − totalFees = closingBalance`.
 * Amounts stay strings — never parse them to a float for display.
 */
export const statementLineSchema = z
  .object({
    entryId: z.string(),
    date: z.string(),
    /** `date` in the merchant's zone, e.g. "2026-12-01T16:00:00+06:00". */
    dateLocal: z.string().nullable().optional(),
    entryType: z.string().optional(),
    description: z.string().optional(),
    transactionId: z.string().nullable().optional(),
    transactionType: z.string().nullable().optional(),
    transactionStatus: z.string().nullable().optional(),
    rail: z.string().nullable().optional(),
    railLabel: z.string().nullable().optional(),
    merchantReference: z.string().nullable().optional(),
    providerReference: z.string().nullable().optional(),
    /** Set for lines with no transaction (adjustments, monthly fees). */
    reference: z.string().nullable().optional(),
    credit: z.string().nullable().optional(),
    debit: z.string().nullable().optional(),
    fee: z.string().nullable().optional(),
    balanceBefore: z.string().nullable().optional(),
    balanceAfter: z.string().nullable().optional(),
  })
  .passthrough()

export const statementAccountSchema = z
  .object({
    walletId: z.string().optional(),
    currency: z.string(),
    openingBalance: z.string().optional(),
    closingBalance: z.string().optional(),
    totalCredits: z.string().optional(),
    totalDebits: z.string().optional(),
    totalFees: z.string().optional(),
    lineCount: z.number().optional(),
    lines: z.array(statementLineSchema).default([]),
  })
  .passthrough()

export const statementResponseSchema = z
  .object({
    merchantId: z.string().optional(),
    environment: portalEnvironmentSchema.optional(),
    /** IANA zone the range and `*Local` fields are in. */
    timezone: z.string().optional(),
    from: z.string().optional(),
    to: z.string().optional(),
    fromLocal: z.string().optional(),
    toLocal: z.string().optional(),
    generatedAt: z.string().optional(),
    accounts: z.array(statementAccountSchema).default([]),
  })
  .passthrough()

export type StatementLine = z.infer<typeof statementLineSchema>
export type StatementAccount = z.infer<typeof statementAccountSchema>
export type StatementResponse = z.infer<typeof statementResponseSchema>

/** Reference shown in the table: merchant reference, else transaction, else adjustment reference. */
export function getStatementLineReference(line: StatementLine) {
  return (
    line.merchantReference?.trim() ||
    line.transactionId?.trim() ||
    line.reference?.trim() ||
    ''
  )
}
