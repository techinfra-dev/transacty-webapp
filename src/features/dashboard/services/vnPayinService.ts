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
import {
  createVnPayinPayloadSchema,
  vnPayinResponseSchema,
  type CreateVnPayinPayload,
  type VnPayinResponse,
} from './vnPayinSchemas.ts'

const PAYINS_PATH = 'me/vn/payins'

function getVnPayinApiErrorMessage(error: unknown) {
  if (error instanceof AxiosError && error.response?.data) {
    const responseData = error.response.data as {
      message?: unknown
      error?: unknown
      code?: unknown
    }
    if (responseData.code === 'market_not_enabled') {
      return 'Enable Vietnam in Settings → Markets before creating VND pay-ins.'
    }
    if (responseData.code === 'payment_provider_rejected') {
      return 'The payment provider rejected this pay-in. Check details and try again.'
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
  return 'Unable to create Vietnam pay-in right now.'
}

export async function createVnPayin(
  payload: CreateVnPayinPayload,
  options: PortalRequestHeaderOptions = {},
): Promise<VnPayinResponse> {
  try {
    const body = createVnPayinPayloadSchema.parse(payload)
    const response = await axiosInstance.post(PAYINS_PATH, body, {
      headers: getPortalAuthHeaders({
        ...options,
        idempotencyKey: getStableIdempotencyKey(PAYINS_PATH, body),
      }),
    })
    const created = vnPayinResponseSchema.parse(response.data)
    releaseIdempotencyKey(PAYINS_PATH, body)
    return created
  } catch (error) {
    throw new Error(getVnPayinApiErrorMessage(error))
  }
}
