import { z } from 'zod'
import { portalEnvironmentSchema } from './customersSchemas.ts'

/** VND is zero-decimal — whole dong only, no separators. */
const vndAmountPattern = /^\d+$/

export const vnPayinMethodSchema = z.enum([
  'BankVA',
  'Momo',
  'ACBVietQR',
  'TechcomVietQR',
])

export const vnPayinCustomerSchema = z.object({
  name: z.string().min(1, 'Customer name is required.'),
  email: z.string().email('Enter a valid customer email.'),
  phone: z.string().min(1, 'Customer phone is required.'),
  deviceId: z.string().min(1, 'Device ID is required.'),
  // Vietnam requires the payer's national ID on every pay-in.
  personalId: z.string().min(1, 'Customer national ID is required.'),
})

export const vnPayinGoodsInfoSchema = z.object({
  name: z.string().min(1, 'Description is required.'),
  id: z.string().optional(),
  price: z.string().optional(),
})

export const createVnPayinPayloadSchema = z.object({
  environment: portalEnvironmentSchema,
  amount: z
    .string()
    .min(1, 'Amount is required.')
    .regex(vndAmountPattern, 'VND amounts must be whole numbers (no decimals).'),
  paymentMethodCode: vnPayinMethodSchema,
  returnUrl: z.string().url('Enter a valid return URL.'),
  customer: vnPayinCustomerSchema,
  goodsInfo: vnPayinGoodsInfoSchema,
})

/**
 * `BankVA` returns `redirectUrl`; the QR methods return `qrCode` plus the
 * payee details and a transfer reference the customer must quote.
 */
export const vnPaymentInfoSchema = z
  .object({
    redirectUrl: z.string().nullable().optional(),
    qrCode: z.string().nullable().optional(),
    payeeName: z.string().nullable().optional(),
    payeePhone: z.string().nullable().optional(),
    matchCode: z.string().nullable().optional(),
  })
  .passthrough()

export const vnPayinResponseSchema = z
  .object({
    transactionId: z.string().min(1).optional(),
    id: z.string().optional(),
    status: z.string().optional(),
    amount: z.string().optional(),
    currency: z.string().optional(),
    platformOrderId: z.string().nullable().optional(),
    paymentInfo: vnPaymentInfoSchema.nullable().optional(),
    expiresAt: z.string().nullable().optional(),
    fees: z
      .object({
        platformFee: z.string().optional(),
        feeType: z.string().optional(),
        feeStatus: z.string().optional(),
      })
      .passthrough()
      .optional(),
    netAmount: z.string().nullable().optional(),
  })
  .passthrough()

export type VnPayinMethod = z.infer<typeof vnPayinMethodSchema>
export type CreateVnPayinPayload = z.infer<typeof createVnPayinPayloadSchema>
export type VnPayinResponse = z.infer<typeof vnPayinResponseSchema>
export type VnPaymentInfo = z.infer<typeof vnPaymentInfoSchema>
