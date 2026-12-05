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
import { stripInternalProviderNames } from '../../../utils/stripProviderNames.ts'
import {
  createPyusdPaymentIntentPayloadSchema,
  getPyusdPaymentIntentId,
  pyusdPaymentIntentSchema,
  type CreatePyusdPaymentIntentPayload,
  type PyusdPaymentIntent,
} from './pyusdPaymentIntentSchemas.ts'

function getPyusdPaymentIntentErrorMessage(error: unknown) {
  const fallback = 'Unable to complete PYUSD payment intent right now.'
  if (error instanceof AxiosError && error.response?.data) {
    const responseData = error.response.data as {
      message?: unknown
      error?: unknown
      code?: unknown
    }
    if (responseData.code === 'payment_unavailable') {
      return 'PYUSD checkout is available in Live mode only. Switch the portal to Live and try again.'
    }
    if (responseData.code === 'market_not_enabled') {
      return 'Enable PYUSD in Settings → Markets before creating a payment intent.'
    }
    if (
      typeof responseData.message === 'string' &&
      responseData.message.trim().length > 0
    ) {
      return stripInternalProviderNames(responseData.message) || fallback
    }
    if (
      typeof responseData.error === 'string' &&
      responseData.error.trim().length > 0
    ) {
      return stripInternalProviderNames(responseData.error) || fallback
    }
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return stripInternalProviderNames(error.message) || fallback
  }
  return fallback
}

export async function createPyusdPaymentIntent(
  payload: CreatePyusdPaymentIntentPayload,
  options: PortalRequestHeaderOptions = {},
): Promise<PyusdPaymentIntent> {
  try {
    const body = createPyusdPaymentIntentPayloadSchema.parse(payload)
    const response = await axiosInstance.post('me/pyusd/payment-intents', body, {
      headers: getPortalAuthHeaders({
        ...options,
        idempotencyKey: getStableIdempotencyKey(
          'me/pyusd/payment-intents',
          body,
        ),
      }),
    })
    const created = pyusdPaymentIntentSchema.parse(response.data)
    releaseIdempotencyKey('me/pyusd/payment-intents', body)
    return created
  } catch (error) {
    throw new Error(getPyusdPaymentIntentErrorMessage(error))
  }
}

export async function getPyusdPaymentIntent(
  transactionId: string,
): Promise<PyusdPaymentIntent> {
  try {
    const response = await axiosInstance.get(
      `me/pyusd/payment-intents/${transactionId}`,
      {
        headers: getPortalAuthHeaders(),
        // Live-only: omit test environment so Tekko does not fail closed.
        params: { environment: 'live' },
      },
    )
    return pyusdPaymentIntentSchema.parse(response.data)
  } catch (error) {
    throw new Error(getPyusdPaymentIntentErrorMessage(error))
  }
}

export { getPyusdPaymentIntentId }
