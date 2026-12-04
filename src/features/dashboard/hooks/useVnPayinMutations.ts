import { useMutation, useQueryClient } from '@tanstack/react-query'
import { usePortalEnvironmentStore } from '../../../store/portalEnvironmentStore.ts'
import { createVnPayin } from '../services/vnPayinService.ts'
import type { CreateVnPayinPayload } from '../services/vnPayinSchemas.ts'
import { prepareMoneyWriteHeaders } from '../utils/prepareSensitiveMutation.ts'

export function useCreateVnPayinMutation() {
  const queryClient = useQueryClient()
  const environment = usePortalEnvironmentStore((state) => state.environment)

  return useMutation({
    mutationFn: async (
      payload: Omit<CreateVnPayinPayload, 'environment'> & {
        environment?: CreateVnPayinPayload['environment']
      },
    ) => {
      const { stepUpToken } = await prepareMoneyWriteHeaders()
      return createVnPayin(
        {
          ...payload,
          environment: payload.environment ?? environment,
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
