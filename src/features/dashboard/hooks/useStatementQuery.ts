import { useQuery } from '@tanstack/react-query'
import { usePortalEnvironmentStore } from '../../../store/portalEnvironmentStore.ts'
import { getAccountStatement } from '../services/statementService.ts'

type UseStatementQueryParams = {
  from: string
  to: string
  currency?: string
  enabled?: boolean
}

export function useStatementQuery({
  from,
  to,
  currency,
  enabled = true,
}: UseStatementQueryParams) {
  const environment = usePortalEnvironmentStore((state) => state.environment)

  return useQuery({
    queryKey: ['account-statement', environment, from, to, currency ?? 'all'],
    queryFn: () => getAccountStatement({ environment, from, to, currency }),
    enabled: enabled && Boolean(from && to),
    staleTime: 30_000,
  })
}
