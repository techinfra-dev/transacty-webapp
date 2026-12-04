import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createVnPayout } from '../services/vnPayoutService.ts'
import type { CreateVnPayoutPayload } from '../services/vnPayoutSchemas.ts'
import { runPayoutWrite } from '../utils/prepareSensitiveMutation.ts'

export function useCreateVnPayoutMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateVnPayoutPayload) => {
      return runPayoutWrite(
        ({ stepUpToken, pin }) =>
          createVnPayout({ ...payload, pin }, { stepUpToken }),
        { description: 'Enter your payout PIN to send this VND payout.' },
      )
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions-list'] }),
        queryClient.invalidateQueries({ queryKey: ['me-balance'] }),
        queryClient.invalidateQueries({ queryKey: ['merchant-wallets'] }),
        queryClient.invalidateQueries({ queryKey: ['payout-approvals'] }),
      ])
    },
  })
}
