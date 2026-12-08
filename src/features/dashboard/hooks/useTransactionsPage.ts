import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue.ts'
import { useTransactionDetailModalStore } from '../../../store/transactionDetailModalStore.ts'
import {
  Route as transactionsRoute,
  type TransactionsSearch,
} from '../../../routes/dashboard.transactions.tsx'
import type { TransactionStatusTabId } from '../components/transactions/TransactionStatusTabs.tsx'
import { useTransactionStatusCounts } from './useTransactionStatusCounts.ts'
import { useTransactionsListQuery } from './useTransactionsQueries.ts'
import type {
  TransactionRailFilter,
  TransactionStatus,
  TransactionType,
} from '../services/transactionsSchemas.ts'
import { customerWalletIdFilterSchema } from '../services/transactionsSchemas.ts'
import {
  getEnabledTransactionRails,
  getTransactionRailFilterOptions,
  transactionRailFilterToApiParam,
} from '../utils/transactionRailUtils.ts'
import { useBalanceQuery } from './useBalanceQuery.ts'
import { useMarketsQuery } from './useMarketsQuery.ts'

/** Search waits this long after typing stops (PORTAL_FRONTEND_SPEC §21). */
const SEARCH_DEBOUNCE_MS = 300
/** The API only searches from 3 characters (a full transaction ID is longer). */
const MIN_SEARCH_LENGTH = 3
const DEFAULT_PAGE_SIZE = 10

/** Filter keys that count as "active filters" (environment is not one). */
const FILTER_KEYS = [
  'q',
  'status',
  'type',
  'rail',
  'customerId',
  'fromDate',
  'toDate',
] as const satisfies ReadonlyArray<keyof TransactionsSearch>

/**
 * Transactions page state. All filtering happens on the server: filters are
 * kept in the URL, sent as query params, and `total` drives pagination. The
 * browser never filters the loaded page.
 */
export function useTransactionsPage() {
  const search = transactionsRoute.useSearch()
  const navigate = useNavigate({ from: transactionsRoute.fullPath })

  /**
   * Update the URL filters. Any filter change goes back to page 1 unless the
   * update sets `page` itself. `replace` keeps typing out of browser history.
   */
  function updateSearch(
    patch: Partial<TransactionsSearch>,
    options: { replace?: boolean } = {},
  ) {
    void navigate({
      search: (previous) => {
        const next: TransactionsSearch = { ...previous, page: undefined, ...patch }
        for (const key of Object.keys(next) as Array<keyof TransactionsSearch>) {
          if (next[key] === undefined || next[key] === '') delete next[key]
        }
        if (next.page === 1) delete next.page
        if (next.pageSize === DEFAULT_PAGE_SIZE) delete next.pageSize
        return next
      },
      replace: options.replace ?? false,
    })
  }

  const currentPage = search.page ?? 1
  const pageSize = search.pageSize ?? DEFAULT_PAGE_SIZE
  const selectedStatus = search.status ?? 'all'
  const selectedMethod = search.type ?? 'all'
  const selectedRail: TransactionRailFilter = search.rail ?? 'all'
  const appliedStartDate = search.fromDate ?? ''
  const appliedEndDate = search.toDate ?? ''

  // Text boxes keep their own value while typing; the URL gets the debounced value.
  const [query, setQueryInput] = useState(search.q ?? '')
  const debouncedQuery = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_MS)
  useEffect(() => {
    void navigate({
      search: (previous) => {
        if ((previous.q ?? '') === debouncedQuery) return previous
        const next = { ...previous, page: undefined, q: debouncedQuery || undefined }
        if (!next.q) delete next.q
        delete next.page
        return next
      },
      replace: true,
    })
  }, [debouncedQuery, navigate])

  const [customerIdFilter, setCustomerIdInput] = useState(search.customerId ?? '')
  const normalizedCustomerId = customerIdFilter.trim()
  const debouncedCustomerId = useDebouncedValue(normalizedCustomerId, SEARCH_DEBOUNCE_MS)
  const isCustomerIdValid =
    normalizedCustomerId.length === 0 ||
    customerWalletIdFilterSchema.safeParse(normalizedCustomerId).success
  const customerIdFilterError = isCustomerIdValid
    ? null
    : 'Enter a valid customer wallet UUID.'
  useEffect(() => {
    const isValid =
      debouncedCustomerId.length === 0 ||
      customerWalletIdFilterSchema.safeParse(debouncedCustomerId).success
    if (!isValid) return
    void navigate({
      search: (previous) => {
        if ((previous.customerId ?? '') === debouncedCustomerId) return previous
        const next = {
          ...previous,
          page: undefined,
          customerId: debouncedCustomerId || undefined,
        }
        if (!next.customerId) delete next.customerId
        delete next.page
        return next
      },
      replace: true,
    })
  }, [debouncedCustomerId, navigate])

  const [isFilterDialogOpen, setIsFilterDialogOpen] = useState(false)
  const [tempStartDate, setTempStartDate] = useState('')
  const [tempEndDate, setTempEndDate] = useState('')

  const openTransactionDetail = useTransactionDetailModalStore(
    (state) => state.openTransactionDetail,
  )
  const closeTransactionDetail = useTransactionDetailModalStore(
    (state) => state.closeTransactionDetail,
  )

  function setSelectedTransactionId(id: string | null) {
    if (id === null) {
      closeTransactionDetail()
    } else {
      openTransactionDetail(id)
    }
  }

  const marketsQuery = useMarketsQuery()
  const balanceQuery = useBalanceQuery()
  const railOptions = useMemo(() => {
    const enabledRails = getEnabledTransactionRails({
      markets: marketsQuery.data,
      wallets: balanceQuery.data?.items,
    })
    return getTransactionRailFilterOptions(enabledRails)
  }, [marketsQuery.data, balanceQuery.data?.items])

  // Drop a rail from the URL that this merchant does not have (only once the
  // rail list has loaded, so a shared link is not wiped on first render).
  const railsLoaded = marketsQuery.isSuccess && balanceQuery.isSuccess
  useEffect(() => {
    if (
      railsLoaded &&
      search.rail &&
      !railOptions.some((option) => option.value === search.rail)
    ) {
      void navigate({
        search: (previous) => {
          const next = { ...previous }
          delete next.rail
          delete next.page
          return next
        },
        replace: true,
      })
    }
  }, [railsLoaded, railOptions, search.rail, navigate])

  const urlQuery = search.q ?? ''
  const serverQuery = urlQuery.length >= MIN_SEARCH_LENGTH ? urlQuery : undefined
  const listType = search.type as TransactionType | undefined
  const listStatus = search.status as TransactionStatus | undefined
  const listRail = transactionRailFilterToApiParam(selectedRail)
  const listCustomerId = search.customerId
  const offset = (currentPage - 1) * pageSize

  const sharedFilters = {
    type: listType,
    customerId: listCustomerId,
    rail: listRail,
    q: serverQuery,
    fromDate: search.fromDate,
    toDate: search.toDate,
  }

  const statusCountsQuery = useTransactionStatusCounts(sharedFilters)

  const transactionsQuery = useTransactionsListQuery(
    { ...sharedFilters, status: listStatus, limit: pageSize, offset },
    { keepPreviousPage: true },
  )

  const filteredTransactions = transactionsQuery.data?.items ?? []
  const totalItems = transactionsQuery.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const startItem = totalItems === 0 || filteredTransactions.length === 0 ? 0 : offset + 1
  const endItem =
    startItem === 0 ? 0 : Math.min(offset + filteredTransactions.length, totalItems)

  const hasActiveFilters =
    FILTER_KEYS.some((key) => search[key] !== undefined) ||
    query.trim().length > 0 ||
    customerIdFilter.trim().length > 0

  const statusTabs = useMemo(
    () => [
      { id: 'all' as const, label: 'All', count: statusCountsQuery.counts.all },
      {
        id: 'success' as const,
        label: 'Successful',
        count: statusCountsQuery.counts.success,
      },
      {
        id: 'pending' as const,
        label: 'Pending',
        count: statusCountsQuery.counts.pending,
      },
      {
        id: 'failed' as const,
        label: 'Failed',
        count: statusCountsQuery.counts.failed,
      },
    ],
    [statusCountsQuery.counts],
  )

  function setQuery(value: string) {
    setQueryInput(value)
  }

  function setCustomerIdFilter(value: string) {
    setCustomerIdInput(value)
  }

  function setStatusTab(id: TransactionStatusTabId) {
    updateSearch({ status: id === 'all' ? undefined : id })
  }

  function setSelectedRail(value: TransactionRailFilter) {
    updateSearch({ rail: value === 'all' ? undefined : value })
  }

  function setSelectedMethod(value: string) {
    updateSearch({
      type: value === 'all' ? undefined : (value as TransactionType),
    })
  }

  function setCurrentPage(next: number | ((previous: number) => number)) {
    const page = typeof next === 'function' ? next(currentPage) : next
    updateSearch({ page: Math.max(1, page) })
  }

  function setPageSize(value: number) {
    updateSearch({ pageSize: value })
  }

  function applyDateFilters() {
    let from = tempStartDate
    let to = tempEndDate
    if (from && to && from > to) {
      ;[from, to] = [to, from]
    }
    updateSearch({ fromDate: from || undefined, toDate: to || undefined })
    setIsFilterDialogOpen(false)
  }

  function resetDateFilters() {
    setTempStartDate('')
    setTempEndDate('')
    updateSearch({ fromDate: undefined, toDate: undefined })
  }

  /** Clear every filter (the environment toggle is not part of the URL). */
  function clearFilters() {
    setQueryInput('')
    setCustomerIdInput('')
    setTempStartDate('')
    setTempEndDate('')
    void navigate({
      search: (previous) =>
        previous.pageSize ? { pageSize: previous.pageSize } : {},
    })
  }

  function openFilterDialog() {
    setTempStartDate(appliedStartDate)
    setTempEndDate(appliedEndDate)
    setIsFilterDialogOpen(true)
  }

  function closeFilterDialog() {
    setTempStartDate(appliedStartDate)
    setTempEndDate(appliedEndDate)
    setIsFilterDialogOpen(false)
  }

  return {
    query,
    setQuery,
    isSearchTooShort:
      query.trim().length > 0 && query.trim().length < MIN_SEARCH_LENGTH,
    selectedRail,
    setSelectedRail,
    railOptions,
    selectedMethod,
    setSelectedMethod,
    selectedStatus,
    customerIdFilter,
    customerIdFilterError,
    setCustomerIdFilter,
    isFilterDialogOpen,
    openFilterDialog,
    closeFilterDialog,
    tempStartDate,
    setTempStartDate,
    tempEndDate,
    setTempEndDate,
    appliedStartDate,
    appliedEndDate,
    applyDateFilters,
    resetDateFilters,
    hasActiveFilters,
    clearFilters,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    setSelectedTransactionId,
    transactionsQuery,
    filteredTransactions,
    totalItems,
    totalPages,
    startItem,
    endItem,
    statusTabs,
    statusTab: selectedStatus as TransactionStatusTabId,
    setStatusTab,
  }
}
