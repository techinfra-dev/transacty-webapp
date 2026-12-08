import { useMemo, useState } from 'react'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue.ts'
import { useTransactionDetailModalStore } from '../../../store/transactionDetailModalStore.ts'
import type { TransactionStatusTabId } from '../components/transactions/TransactionStatusTabs.tsx'
import { useTransactionStatusCounts } from './useTransactionStatusCounts.ts'
import {
  useTransactionsFilterScanQuery,
  useTransactionsListQuery,
} from './useTransactionsQueries.ts'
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

export function useTransactionsPage() {
  const [query, setQuery] = useState('')
  const [selectedRail, setSelectedRail] = useState<TransactionRailFilter>('all')
  const [selectedMethod, setSelectedMethod] = useState('all')
  const [selectedStatus, setSelectedStatus] = useState('all')
  const [customerIdFilter, setCustomerIdFilter] = useState('')
  const [isFilterDialogOpen, setIsFilterDialogOpen] = useState(false)
  const [tempStartDate, setTempStartDate] = useState('')
  const [tempEndDate, setTempEndDate] = useState('')
  const [appliedStartDate, setAppliedStartDate] = useState('')
  const [appliedEndDate, setAppliedEndDate] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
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
  const normalizedCustomerId = customerIdFilter.trim()
  const debouncedCustomerId = useDebouncedValue(normalizedCustomerId, 350)
  const isCustomerIdValid =
    normalizedCustomerId.length === 0 ||
    customerWalletIdFilterSchema.safeParse(normalizedCustomerId).success
  const isDebouncedCustomerIdValid =
    debouncedCustomerId.length > 0 &&
    customerWalletIdFilterSchema.safeParse(debouncedCustomerId).success
  const customerIdFilterError = isCustomerIdValid
    ? null
    : 'Enter a valid customer wallet UUID.'
  const normalizedQuery = query.trim().toLowerCase()
  const debouncedQuery = useDebouncedValue(normalizedQuery, 350)
  const offset = (currentPage - 1) * pageSize
  const listType =
    selectedMethod === 'all' ? undefined : (selectedMethod as TransactionType)
  const listStatus =
    selectedStatus === 'all' ? undefined : (selectedStatus as TransactionStatus)
  const listCustomerId =
    isCustomerIdValid && isDebouncedCustomerIdValid
      ? debouncedCustomerId
      : undefined
  const marketsQuery = useMarketsQuery()
  const balanceQuery = useBalanceQuery()
  const railOptions = useMemo(() => {
    const enabledRails = getEnabledTransactionRails({
      markets: marketsQuery.data,
      wallets: balanceQuery.data?.items,
    })
    return getTransactionRailFilterOptions(enabledRails)
  }, [marketsQuery.data, balanceQuery.data?.items])

  const effectiveSelectedRail: TransactionRailFilter =
    selectedRail === 'all' ||
    railOptions.some((option) => option.value === selectedRail)
      ? selectedRail
      : 'all'
  const listRail = transactionRailFilterToApiParam(effectiveSelectedRail)

  const statusCountsQuery = useTransactionStatusCounts({
    type: listType,
    customerId: listCustomerId,
    rail: listRail,
  })

  const hasSearchOrDateFilter =
    debouncedQuery.length > 0 ||
    appliedStartDate.length > 0 ||
    appliedEndDate.length > 0

  const pagedTransactionsQuery = useTransactionsListQuery(
    {
      type: listType,
      status: listStatus,
      customerId: listCustomerId,
      rail: listRail,
      limit: pageSize,
      offset,
    },
    { enabled: !hasSearchOrDateFilter },
  )

  const scanTransactionsQuery = useTransactionsFilterScanQuery(
    {
      type: listType,
      status: listStatus,
      customerId: listCustomerId,
      rail: listRail,
    },
    { enabled: hasSearchOrDateFilter },
  )

  const transactionsQuery = hasSearchOrDateFilter
    ? scanTransactionsQuery
    : pagedTransactionsQuery

  const filteredAllTransactions = useMemo(() => {
    const sourceItems = transactionsQuery.data?.items ?? []
    if (!hasSearchOrDateFilter) {
      return sourceItems
    }
    const startTime = appliedStartDate
      ? new Date(`${appliedStartDate}T00:00:00`).getTime()
      : Number.NEGATIVE_INFINITY
    const endTime = appliedEndDate
      ? new Date(`${appliedEndDate}T23:59:59.999`).getTime()
      : Number.POSITIVE_INFINITY

    return sourceItems.filter((transaction) => {
      const matchesQuery =
        debouncedQuery.length === 0 ||
        transaction.id.toLowerCase().includes(debouncedQuery) ||
        (transaction.platformOrderId || '')
          .toLowerCase()
          .includes(debouncedQuery) ||
        (transaction.customerWalletId || '')
          .toLowerCase()
          .includes(debouncedQuery)

      const transactionTime = new Date(transaction.createdAt).getTime()
      const matchesDateRange =
        !Number.isNaN(transactionTime) &&
        transactionTime >= startTime &&
        transactionTime <= endTime

      return matchesQuery && matchesDateRange
    })
  }, [
    appliedEndDate,
    appliedStartDate,
    debouncedQuery,
    hasSearchOrDateFilter,
    transactionsQuery.data?.items,
  ])

  const scanTotal = scanTransactionsQuery.data?.total ?? 0
  const scannedCount = scanTransactionsQuery.data?.items.length ?? 0
  const scanTruncationNotice =
    hasSearchOrDateFilter &&
    !scanTransactionsQuery.isPending &&
    !scanTransactionsQuery.isError &&
    scanTotal > scannedCount
      ? `Showing matches from the latest ${scannedCount.toLocaleString()} of ${scanTotal.toLocaleString()} transactions. Narrow type, status, rail, or customer filters to refine results.`
      : null

  const totalItems = hasSearchOrDateFilter
    ? filteredAllTransactions.length
    : (pagedTransactionsQuery.data?.total ?? 0)
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const safeOffset = (safeCurrentPage - 1) * pageSize
  const filteredTransactions = useMemo(() => {
    if (!hasSearchOrDateFilter) {
      return filteredAllTransactions
    }
    return filteredAllTransactions.slice(safeOffset, safeOffset + pageSize)
  }, [filteredAllTransactions, hasSearchOrDateFilter, pageSize, safeOffset])

  const startItem = totalItems === 0 ? 0 : safeOffset + 1
  const endItem =
    totalItems === 0
      ? 0
      : Math.min(safeOffset + filteredTransactions.length, totalItems)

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

  function setStatusTab(id: TransactionStatusTabId) {
    setSelectedStatus(id)
    setCurrentPage(1)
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
    selectedRail: effectiveSelectedRail,
    setSelectedRail,
    railOptions,
    selectedMethod,
    setSelectedMethod,
    selectedStatus,
    setSelectedStatus,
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
    setAppliedStartDate,
    appliedEndDate,
    setAppliedEndDate,
    currentPage: safeCurrentPage,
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
    scanTruncationNotice,
  }
}
