import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { Route as dashboardRoute } from './dashboard.tsx'
import type {
  TransactionStatus,
  TransactionType,
} from '../features/dashboard/services/transactionsSchemas.ts'

/**
 * Transactions filters live in the URL so a filtered view can be shared and
 * survives a refresh. Every field is optional; a missing field means "no filter".
 */
export type TransactionsSearch = {
  q?: string
  status?: TransactionStatus
  type?: TransactionType
  rail?: string
  customerId?: string
  /** YYYY-MM-DD, whole day in the merchant's time zone. */
  fromDate?: string
  toDate?: string
  page?: number
  pageSize?: number
}

const STATUSES = new Set<string>(['pending', 'success', 'failed'])
const TYPES = new Set<string>(['payin', 'payout', 'transfer', 'refund'])
const PAGE_SIZES = new Set<number>([10, 25, 50, 100])
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

function readString(value: unknown) {
  if (typeof value === 'number') return String(value)
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function readPositiveInt(value: unknown) {
  const n = typeof value === 'number' ? value : Number(readString(value))
  return Number.isInteger(n) && n > 0 ? n : undefined
}

function validateTransactionsSearch(
  search: Record<string, unknown>,
): TransactionsSearch {
  const result: TransactionsSearch = {}
  const q = readString(search.q)
  if (q) result.q = q.slice(0, 200)
  const status = readString(search.status)
  if (status && STATUSES.has(status)) result.status = status as TransactionStatus
  const type = readString(search.type)
  if (type && TYPES.has(type)) result.type = type as TransactionType
  const rail = readString(search.rail)?.toLowerCase()
  if (rail && rail !== 'all') result.rail = rail
  const customerId = readString(search.customerId)
  if (customerId) result.customerId = customerId
  const fromDate = readString(search.fromDate)
  if (fromDate && DATE_KEY.test(fromDate)) result.fromDate = fromDate
  const toDate = readString(search.toDate)
  if (toDate && DATE_KEY.test(toDate)) result.toDate = toDate
  const page = readPositiveInt(search.page)
  if (page && page > 1) result.page = page
  const pageSize = readPositiveInt(search.pageSize)
  if (pageSize && PAGE_SIZES.has(pageSize) && pageSize !== 10) {
    result.pageSize = pageSize
  }
  return result
}

export const Route = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/transactions',
  validateSearch: validateTransactionsSearch,
  component: lazyRouteComponent(
    () => import('../features/dashboard/pages/DashboardTransactionsPage.tsx'),
    'DashboardTransactionsPage',
  ),
})
