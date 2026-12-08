import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { usePortalEnvironmentStore } from '../../../store/portalEnvironmentStore.ts'
import {
  createRefund,
  createTransfer,
  getTransaction,
  listTransactions,
} from '../services/transactionsService.ts'
import type {
  CreateRefundPayload,
  CreateTransferPayload,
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
    q?: string
    fromDate?: string
    toDate?: string
    limit: number
    offset: number
  },
  options?: { enabled?: boolean; keepPreviousPage?: boolean },
) {
  const environment = usePortalEnvironmentStore((state) => state.environment)

  const {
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
  } = params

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
      q ?? null,
      fromDate ?? null,
      toDate ?? null,
    ],
    queryFn: ({ signal }) =>
      listTransactions({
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
      }),
    enabled: options?.enabled ?? true,
    // Keep the current rows on screen while the next filter/page loads.
    placeholderData: options?.keepPreviousPage ? keepPreviousData : undefined,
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
