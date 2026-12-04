import { z } from 'zod'
import { PAYOUT_PIN_PATTERN } from './payoutPinSchemas.ts'
import { cardHolderInfoSchema, payoutEnvironmentSchema } from './payoutsSchemas.ts'

/** VND is zero-decimal — whole dong only. */
const vndAmountPattern = /^\d+$/

/**
 * Beneficiary account. Note the misspelled `benificiaryAccountInfo` key on the
 * payload below — that is the API contract, not a typo here.
 *
 * Vietnam additionally requires the beneficiary's national ID.
 */
export const vnBeneficiaryAccountInfoSchema = z.object({
  number: z.string().min(1, 'Beneficiary account number is required.'),
  holderName: z.string().min(1, 'Account holder name is required.'),
  orgName: z.string().min(1, 'Organization name is required.'),
  orgCode: z.string().min(1, 'Organization code is required.'),
  orgId: z.string().min(1, 'Organization ID is required.'),
  personalId: z.string().min(1, 'Beneficiary national ID is required.'),
})

export const createVnPayoutPayloadSchema = z
  .object({
    environment: payoutEnvironmentSchema.default('test'),
    amount: z
      .string()
      .min(1, 'Amount is required.')
      .regex(vndAmountPattern, 'VND amounts must be whole numbers (no decimals).'),
    // Collected at submit time by the PIN prompt — never persisted client-side.
    pin: z.string().regex(PAYOUT_PIN_PATTERN).optional(),
    benificiaryAccountInfo: vnBeneficiaryAccountInfoSchema,
    confirmAccountNumber: z.string().min(1, 'Confirm the account number.'),
    cardHolderInfo: cardHolderInfoSchema,
  })
  .refine(
    (data) =>
      data.confirmAccountNumber.trim() === data.benificiaryAccountInfo.number.trim(),
    {
      message: 'Account number and confirmation do not match',
      path: ['confirmAccountNumber'],
    },
  )

export const vnPayoutRecipientSchema = z
  .object({
    masked: z.string().optional(),
    benificiaryAccountInfo: vnBeneficiaryAccountInfoSchema.partial().optional(),
  })
  .passthrough()

export const vnPayoutInstanceSchema = z
  .object({
    reference: z.string().optional(),
    transactionId: z.string().optional(),
    id: z.string().optional(),
    status: z.string().optional(),
    amount: z.string().optional(),
    currency: z.string().optional(),
    recipient: vnPayoutRecipientSchema.optional(),
    fees: z
      .object({
        platformFee: z.string().optional(),
        feeType: z.string().optional(),
        feeStatus: z.string().optional(),
      })
      .passthrough()
      .optional(),
    totalWalletDebit: z.string().nullable().optional(),
    debitAmount: z.string().nullable().optional(),
    message: z.string().optional(),
  })
  .passthrough()

export type CreateVnPayoutPayload = z.infer<typeof createVnPayoutPayloadSchema>
export type VnPayoutInstance = z.infer<typeof vnPayoutInstanceSchema>
export type VnBeneficiaryAccountInfo = z.infer<
  typeof vnBeneficiaryAccountInfoSchema
>

/** Form state: environment is applied by the mutation, not the form. */
export type VnPayoutFormPayload = Omit<CreateVnPayoutPayload, 'environment'>
