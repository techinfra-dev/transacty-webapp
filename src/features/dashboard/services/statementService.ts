import { AxiosError } from 'axios'
import { axiosInstance } from '../../../api/axiosInstance.ts'
import { getAuthToken } from '../../auth/services/authSession.ts'
import type { PortalEnvironment } from '../../../types/portalEnvironment.ts'
import {
  toReconciliationApiFromParam,
  toReconciliationApiToParam,
} from '../utils/reconciliationDateUtils.ts'
import {
  statementResponseSchema,
  type StatementResponse,
} from './statementSchemas.ts'

const STATEMENT_PATH = 'me/statement'

function getStatementErrorMessage(error: unknown) {
  if (error instanceof AxiosError) {
    const responseData = error.response?.data as
      | { message?: unknown; error?: unknown }
      | undefined
    const apiMessage =
      typeof responseData?.message === 'string'
        ? responseData.message.trim()
        : typeof responseData?.error === 'string'
          ? responseData.error.trim()
          : ''

    if (error.response?.status === 400) {
      if (apiMessage.includes('Invalid datetime')) {
        return 'Choose valid start and end dates.'
      }
      return apiMessage || 'Invalid date range. Maximum range is 93 days.'
    }
    if (apiMessage.length > 0) {
      return apiMessage
    }
  }
  return 'Unable to load the account statement right now.'
}

function getAuthHeader() {
  const token = getAuthToken()
  if (!token) {
    throw new Error('You are not authenticated')
  }
  return { Authorization: `Bearer ${token}` }
}

function buildParams(params: {
  environment: PortalEnvironment
  from: string
  to: string
  currency?: string
}) {
  const currency = params.currency?.trim().toUpperCase()
  return {
    environment: params.environment,
    from: toReconciliationApiFromParam(params.from),
    to: toReconciliationApiToParam(params.to),
    // Omitted entirely for "all currencies".
    ...(currency ? { currency } : {}),
  }
}

export async function getAccountStatement(params: {
  environment: PortalEnvironment
  from: string
  to: string
  currency?: string
}): Promise<StatementResponse> {
  try {
    const response = await axiosInstance.get(STATEMENT_PATH, {
      headers: getAuthHeader(),
      params: { ...buildParams(params), format: 'json' },
    })
    return statementResponseSchema.parse(response.data)
  } catch (error) {
    throw new Error(getStatementErrorMessage(error))
  }
}

/** Server CSV export. Caller falls back to a client-built CSV on failure. */
export async function downloadStatementCsv(params: {
  environment: PortalEnvironment
  from: string
  to: string
  currency?: string
}): Promise<void> {
  const response = await axiosInstance.get(STATEMENT_PATH, {
    headers: getAuthHeader(),
    params: { ...buildParams(params), format: 'csv' },
    responseType: 'blob',
  })

  const blob = response.data as Blob
  if (!(blob instanceof Blob) || blob.size === 0) {
    throw new Error('Empty statement CSV response.')
  }

  // An error can still arrive as JSON under responseType: 'blob'.
  const contentType = String(response.headers['content-type'] ?? '')
  if (contentType.includes('application/json')) {
    const text = await blob.text()
    let message = 'Unable to export the statement CSV.'
    try {
      const parsed = JSON.parse(text) as { message?: string; error?: string }
      message = parsed.message || parsed.error || message
    } catch {
      // Keep the default when the body is not JSON.
    }
    throw new Error(message)
  }

  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `statement-${params.environment}.csv`
  link.click()
  window.URL.revokeObjectURL(url)
}
