import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAppToastStore } from '../../../store/appToastStore.ts'
import { useMerchantTimezoneStore } from '../../../store/merchantTimezoneStore.ts'
import {
  formatTimeZoneLabel,
  isValidTimeZone,
} from '../../../utils/merchantDateFormat.ts'
import {
  getMerchantTimezone,
  updateMerchantTimezone,
} from '../services/timezoneService.ts'

export const MERCHANT_TIMEZONE_QUERY_KEY = ['merchant-timezone'] as const

export function useMerchantTimezoneQuery(enabled = true) {
  return useQuery({
    queryKey: MERCHANT_TIMEZONE_QUERY_KEY,
    queryFn: getMerchantTimezone,
    enabled,
    staleTime: 5 * 60_000,
    retry: 1,
  })
}

export function useUpdateMerchantTimezoneMutation() {
  const queryClient = useQueryClient()
  const setTimeZone = useMerchantTimezoneStore((state) => state.setTimeZone)
  const showToast = useAppToastStore((state) => state.showToast)

  return useMutation({
    mutationFn: updateMerchantTimezone,
    onSuccess: (data) => {
      queryClient.setQueryData(MERCHANT_TIMEZONE_QUERY_KEY, data)
      setTimeZone(isValidTimeZone(data.timezone) ? data.timezone : null)
      showToast(`Dates now show in ${formatTimeZoneLabel(data.timezone)}.`, 'success')
      // Report and statement ranges are whole days in this zone.
      void queryClient.invalidateQueries({ queryKey: ['account-statement'] })
      void queryClient.invalidateQueries({ queryKey: ['reconciliation-report'] })
    },
  })
}
