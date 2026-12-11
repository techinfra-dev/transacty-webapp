import { z } from 'zod'

/** Section J: prospect asks for an invitation. */
export const accessRequestPayloadSchema = z.object({
  businessName: z.string().trim().min(1, 'Business name is required.').max(200),
  email: z.string().trim().pipe(z.email('Enter a valid business email.')),
  country: z.string().trim().max(100).optional(),
  website: z.string().trim().max(300).optional(),
  message: z.string().trim().max(2000).optional(),
  captchaToken: z.string().min(1).optional(),
})

export const accessRequestResponseSchema = z
  .object({
    ok: z.boolean().optional(),
    message: z.string().optional(),
  })
  .passthrough()

/** Section J: state of a one-time invite link. */
export const inviteStateSchema = z.enum([
  'active',
  'used',
  'expired',
  'revoked',
  'unknown',
])

export const inviteLookupResponseSchema = z
  .object({
    valid: z.boolean(),
    state: inviteStateSchema.or(z.string().min(1)),
    email: z.string().nullable().optional(),
    businessName: z.string().nullable().optional(),
    expiresAt: z.string().nullable().optional(),
    signupMode: z.string().nullable().optional(),
  })
  .passthrough()

export type AccessRequestPayload = z.infer<typeof accessRequestPayloadSchema>
export type AccessRequestResponse = z.infer<typeof accessRequestResponseSchema>
export type InviteLookupResponse = z.infer<typeof inviteLookupResponseSchema>
export type InviteState = z.infer<typeof inviteStateSchema>

/** Copy for each non-usable invite state (section J). */
export const INVITE_STATE_MESSAGES: Record<string, string> = {
  used: 'This invitation was already used. Sign in instead.',
  expired: 'This invitation has expired. Ask Transacty for a new one.',
  revoked: 'This invitation link is invalid.',
  unknown: 'This invitation link is invalid.',
}

export function getInviteStateMessage(state: string) {
  return INVITE_STATE_MESSAGES[state] ?? INVITE_STATE_MESSAGES.unknown
}
