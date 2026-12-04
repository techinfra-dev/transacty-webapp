import { AxiosError } from 'axios'
import { axiosInstance } from '../../../api/axiosInstance.ts'
import {
  getPortalAuthHeaders,
  type PortalRequestHeaderOptions,
} from '../../../api/portalAuthHeaders.ts'
import {
  getStableIdempotencyKey,
  releaseIdempotencyKey,
} from '../../../utils/idempotency.ts'
import { assertNotPayoutPinError } from '../utils/payoutPinErrors.ts'
import { parsePayoutCreateResponse } from './payoutCreateResult.ts'
import type { PayoutCreateResult } from './payoutCreateResult.ts'
import {
  createVnPayoutPayloadSchema,
  vnPayoutInstanceSchema,
  type CreateVnPayoutPayload,
  type VnPayoutInstance,
} from './vnPayoutSchemas.ts'

const PAYOUTS_PATH = 'me/vn/payouts'

function getVnPayoutApiErrorMessage(error: unknown) {
  if (error instanceof AxiosError && error.response?.data) {
    const responseData = error.response.data as {
      message?: unknown
      error?: unknown
      code?: unknown
    }
    if (responseData.code === 'market_not_enabled') {
      return 'Enable Vietnam in Settings → Markets before sending VND payouts.'
    }
    if (
      typeof responseData.message === 'string' &&
      responseData.message.trim().length > 0
    ) {
      return responseData.message.trim()
    }
    if (
      typeof responseData.error === 'string' &&
      responseData.error.trim().length > 0
    ) {
      return responseData.error.trim()
    }
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message
  }
  return 'Unable to complete the VND payout right now.'
}

export async function createVnPayout(
  payload: CreateVnPayoutPayload,
  options: PortalRequestHeaderOptions = {},
): Promise<PayoutCreateResult<VnPayoutInstance>> {
  try {
    const body = createVnPayoutPayloadSchema.parse(payload)
    const response = await axiosInstance.post(PAYOUTS_PATH, body, {
      headers: getPortalAuthHeaders({
        ...options,
        idempotencyKey: getStableIdempotencyKey(PAYOUTS_PATH, body),
      }),
    })
    const created = parsePayoutCreateResponse(
      response.data,
      vnPayoutInstanceSchema,
      response.status,
    )
    releaseIdempotencyKey(PAYOUTS_PATH, body)
    return created
  } catch (error) {
    assertNotPayoutPinError(error)
    throw new Error(getVnPayoutApiErrorMessage(error))
  }
}

export async function getVnPayout(
  transactionId: string,
): Promise<VnPayoutInstance> {
  try {
    const response = await axiosInstance.get(
      `${PAYOUTS_PATH}/${encodeURIComponent(transactionId)}`,
      { headers: getPortalAuthHeaders() },
    )
    return vnPayoutInstanceSchema.parse(response.data)
  } catch (error) {
    throw new Error(getVnPayoutApiErrorMessage(error))
  }
}
