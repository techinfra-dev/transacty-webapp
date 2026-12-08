import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { usePortalEnvironmentStore } from '../../../store/portalEnvironmentStore.ts'
import {
  createRefund,
  createTransfer,
  getTransaction,
  listTransactions,
} from '../services/transactionsService.ts'
import { TRANSACTIONS_LIST_MAX_LIMIT } from '../components/transactions/transactionConstants.ts'
import type {
  CreateRefundPayload,
  CreateTransferPayload,
  TransactionItem,
  TransactionRailApi,
  TransactionStatus,
  TransactionType,
} from '../services/transactionsSchemas.ts'
import { prepareMoneyWriteHeaders } from '../utils/prepareSensitiveMutation.ts'

export function useTransactionsListQuery(
  params: {
    type?: TransactionType
    status?: TransactionStatus
    customerId?: string
    rail?: TransactionRailApi
    currency?: string
    limit: number
    offset: number
  },
  options?: { enabled?: boolean },
) {
  const environment = usePortalEnvironmentStore((state) => state.environment)

  const { type, status, customerId, rail, currency, limit, offset } = params

  return useQuery({
    queryKey: [
      'transactions-list',
      environment,
      limit,
      offset,
      type ?? null,
      status ?? null,
      customerId ?? null,
      rail ?? null,
      currency ?? null,
    ],
    queryFn: ({ signal }) =>
      listTransactions({
        environment,
        type,
        status,
        customerId,
        rail,
        currency,
        limit,
        offset,
        signal,
      }),
    enabled: options?.enabled ?? true,
    retry: false,
  })
}

const MAX_FILTER_SCAN_RECORDS = 2000

/**
 * Fetches paginated pages from `GET me/transactions` when client-side search or
 * date filters are active, because the endpoint does not yet support `search` /
 * `from` / `to` query parameters.
 */
export function useTransactionsFilterScanQuery(
  params: {
    type?: TransactionType
    status?: TransactionStatus
    customerId?: string
    rail?: TransactionRailApi
    currency?: string
  },
  options?: { enabled?: boolean },
) {
  const environment = usePortalEnvironmentStore((state) => state.environment)
  const { type, status, customerId, rail, currency } = params

  return useQuery({
    queryKey: [
      'transactions-list',
      'filter-scan',
      environment,
      type ?? null,
      status ?? null,
      customerId ?? null,
      rail ?? null,
      currency ?? null,
    ],
    queryFn: async ({ signal }) => {
      const collected: TransactionItem[] = []
      let offset = 0
      let serverTotal = 0

      while (collected.length < MAX_FILTER_SCAN_RECORDS) {
        const remainingCapacity = MAX_FILTER_SCAN_RECORDS - collected.length
        const page = await listTransactions({
          environment,
          type,
          status,
          customerId,
          rail,
          currency,
          limit: Math.min(TRANSACTIONS_LIST_MAX_LIMIT, remainingCapacity),
          offset,
          signal,
        })
        serverTotal = page.total
        if (page.items.length === 0) {
          break
        }
        collected.push(...page.items)
        offset += page.items.length
        if (collected.length >= page.total) {
          break
        }
      }

      return {
        items: collected,
        total: serverTotal,
        limit: TRANSACTIONS_LIST_MAX_LIMIT,
        offset: 0,
      }
    },
    enabled: options?.enabled ?? false,
    staleTime: 30_000,
    retry: false,
  })
}

export function useTransactionDetailQuery(
  transactionId: string | null,
  enabled = true,
) {
  const environment = usePortalEnvironmentStore((state) => state.environment)

  return useQuery({
    queryKey: ['transaction-detail', environment, transactionId],
    queryFn: () => getTransaction(transactionId as string, environment),
    enabled: Boolean(transactionId) && enabled,
  })
}

export function useCreateTransferMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Omit<CreateTransferPayload, 'environment'>) => {
      const { stepUpToken } = await prepareMoneyWriteHeaders()
      return createTransfer(
        {
          ...payload,
          environment: usePortalEnvironmentStore.getState().environment,
        },
        { stepUpToken },
      )
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions-list'] }),
        queryClient.invalidateQueries({ queryKey: ['me-balance'] }),
        queryClient.invalidateQueries({ queryKey: ['merchant-wallets'] }),
      ])
    },
  })
}

export function useCreateRefundMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Omit<CreateRefundPayload, 'environment'>) => {
      const { stepUpToken } = await prepareMoneyWriteHeaders()
      return createRefund(
        {
          ...payload,
          environment: usePortalEnvironmentStore.getState().environment,
        },
        { stepUpToken },
      )
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions-list'] }),
        queryClient.invalidateQueries({ queryKey: ['me-balance'] }),
        queryClient.invalidateQueries({ queryKey: ['merchant-wallets'] }),
      ])
    },
  })
}
