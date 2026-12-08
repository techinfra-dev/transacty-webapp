import { AxiosError } from 'axios'
import { axiosInstance } from '../../../api/axiosInstance.ts'
import { getAuthToken } from '../../auth/services/authSession.ts'
import {
  getPortalAuthHeaders,
  type PortalRequestHeaderOptions,
} from '../../../api/portalAuthHeaders.ts'
import {
  getStableIdempotencyKey,
  releaseIdempotencyKey,
} from '../../../utils/idempotency.ts'
import type { PortalEnvironment } from '../../../types/portalEnvironment.ts'
import {
  createRefundPayloadSchema,
  createTransferPayloadSchema,
  transactionDetailSchema,
  transactionsListResponseSchema,
  type CreateRefundPayload,
  type CreateTransferPayload,
  type TransactionRailApi,
  type TransactionStatus,
  type TransactionType,
} from './transactionsSchemas.ts'

function getTransactionsApiErrorMessage(error: unknown) {
  if (error instanceof AxiosError && error.response?.data) {
    const responseData = error.response.data as {
      message?: unknown
      error?: unknown
    }
    if (
      typeof responseData.message === 'string' &&
      responseData.message.trim().length > 0
    ) {
      return responseData.message
    }
    if (
      typeof responseData.error === 'string' &&
      responseData.error.trim().length > 0
    ) {
      return responseData.error
    }
  }
  return 'Unable to complete this transaction request right now.'
}

function getAuthHeader() {
  const token = getAuthToken()
  if (!token) {
    throw new Error('You are not authenticated')
  }
  return {
    Authorization: `Bearer ${token}`,
  }
}

export async function listTransactions(params: {
  environment: PortalEnvironment
  type?: TransactionType
  status?: TransactionStatus
  customerId?: string
  rail?: TransactionRailApi
  currency?: string
  /** Server-side search (transaction ID, references, customer details). */
  q?: string
  /** YYYY-MM-DD, whole days in the merchant's time zone, both included. */
  fromDate?: string
  toDate?: string
  limit: number
  offset: number
  signal?: AbortSignal
}) {
  try {
    const {
      environment,
      type,
      status,
      customerId,
      rail,
      currency,
      q,
      fromDate,
      toDate,
      limit,
      offset,
      signal,
    } = params
    const response = await axiosInstance.get('me/transactions', {
      headers: getAuthHeader(),
      signal,
      params: {
        environment,
        limit,
        offset,
        ...(type ? { type } : {}),
        ...(status ? { status } : {}),
        ...(customerId ? { customerId } : {}),
        ...(rail ? { rail } : {}),
        ...(currency ? { currency } : {}),
        ...(q ? { q } : {}),
        ...(fromDate ? { fromDate } : {}),
        ...(toDate ? { toDate } : {}),
      },
    })
    return transactionsListResponseSchema.parse(response.data)
  } catch (error) {
    throw new Error(getTransactionsApiErrorMessage(error))
  }
}

export async function getTransaction(
  transactionId: string,
  environment: PortalEnvironment,
) {
  try {
    const response = await axiosInstance.get(`me/transactions/${transactionId}`, {
      headers: getAuthHeader(),
      params: { environment },
    })
    return transactionDetailSchema.parse(response.data)
  } catch (error) {
    throw new Error(getTransactionsApiErrorMessage(error))
  }
}

export async function createTransfer(
  payload: CreateTransferPayload,
  options: PortalRequestHeaderOptions = {},
) {
  try {
    const validatedPayload = createTransferPayloadSchema.parse(payload)
    const response = await axiosInstance.post('me/transfers', validatedPayload, {
      headers: getPortalAuthHeaders({
        ...options,
        idempotencyKey: getStableIdempotencyKey(
          'me/transfers',
          validatedPayload,
        ),
      }),
    })
    const created = transactionDetailSchema.parse(response.data)
    releaseIdempotencyKey('me/transfers', validatedPayload)
    return created
  } catch (error) {
    throw new Error(getTransactionsApiErrorMessage(error))
  }
}

export async function createRefund(
  payload: CreateRefundPayload,
  options: PortalRequestHeaderOptions = {},
) {
  try {
    const validatedPayload = createRefundPayloadSchema.parse(payload)
    const response = await axiosInstance.post('me/refunds', validatedPayload, {
      headers: getPortalAuthHeaders({
        ...options,
        idempotencyKey: getStableIdempotencyKey('me/refunds', validatedPayload),
      }),
    })
    const created = transactionDetailSchema.parse(response.data)
    releaseIdempotencyKey('me/refunds', validatedPayload)
    return created
  } catch (error) {
    throw new Error(getTransactionsApiErrorMessage(error))
  }
}
