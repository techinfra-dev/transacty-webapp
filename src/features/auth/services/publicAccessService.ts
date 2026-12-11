import { AxiosError } from 'axios'
import { publicAxiosInstance } from '../../../api/publicAxiosInstance.ts'
import { getRateLimitMessage, isRateLimitError } from '../../../api/rateLimit.ts'
import {
  accessRequestPayloadSchema,
  accessRequestResponseSchema,
  inviteLookupResponseSchema,
  type AccessRequestPayload,
  type AccessRequestResponse,
  type InviteLookupResponse,
} from './publicAccessSchemas.ts'

function getPublicApiErrorMessage(error: unknown) {
  // 429: too many access requests from this network (3/hour).
  if (isRateLimitError(error)) {
    return getRateLimitMessage(
      error,
      'Too many requests from this network. Please try again later.',
    )
  }
  if (error instanceof AxiosError && error.response?.data) {
    const data = error.response.data as { message?: unknown; error?: unknown }
    if (typeof data.message === 'string' && data.message.trim()) {
      return data.message.trim()
    }
    if (typeof data.error === 'string' && data.error.trim()) {
      return data.error.trim()
    }
  }
  return 'Something went wrong. Please try again.'
}

export async function createAccessRequest(
  payload: AccessRequestPayload,
): Promise<AccessRequestResponse> {
  try {
    const body = accessRequestPayloadSchema.parse(payload)
    const response = await publicAxiosInstance.post('access-requests', body)
    return accessRequestResponseSchema.parse(response.data)
  } catch (error) {
    throw new Error(getPublicApiErrorMessage(error))
  }
}

/**
 * Looks up an invite token from the signup link.
 *
 * Never throws for an unusable invite — an expired or already-used link is a
 * normal state the signup page renders, not an error.
 */
export async function lookupInvite(
  token: string,
): Promise<InviteLookupResponse> {
  try {
    const response = await publicAxiosInstance.get(
      `invites/${encodeURIComponent(token)}`,
    )
    return inviteLookupResponseSchema.parse(response.data)
  } catch (error) {
    if (error instanceof AxiosError && error.response) {
      const parsed = inviteLookupResponseSchema.safeParse(error.response.data)
      if (parsed.success) {
        return parsed.data
      }
      return { valid: false, state: 'unknown' }
    }
    throw new Error(getPublicApiErrorMessage(error))
  }
}
