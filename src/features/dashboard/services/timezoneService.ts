import { AxiosError } from 'axios'
import { z } from 'zod'
import { axiosInstance } from '../../../api/axiosInstance.ts'
import { getPortalAuthHeaders } from '../../../api/portalAuthHeaders.ts'

const TIMEZONE_PATH = 'me/timezone'

/**
 * `source`: `merchant` (chosen in Settings), `market` (default from the
 * merchant's market, e.g. Kenya → Africa/Nairobi) or `default` (UTC).
 */
export const merchantTimezoneSchema = z.object({
  timezone: z.string().min(1),
  source: z.enum(['merchant', 'market', 'default']).catch('default'),
})

export type MerchantTimezone = z.infer<typeof merchantTimezoneSchema>

function getTimezoneErrorMessage(error: unknown, fallback: string) {
  if (error instanceof AxiosError) {
    if (error.response?.status === 403) {
      return 'Only admins can change the time zone.'
    }
    const data = error.response?.data as
      | { message?: unknown; error?: unknown }
      | undefined
    const message =
      typeof data?.message === 'string'
        ? data.message.trim()
        : typeof data?.error === 'string'
          ? data.error.trim()
          : ''
    if (message) {
      return message
    }
  }
  return fallback
}

export async function getMerchantTimezone(): Promise<MerchantTimezone> {
  try {
    const response = await axiosInstance.get(TIMEZONE_PATH, {
      headers: getPortalAuthHeaders(),
    })
    return merchantTimezoneSchema.parse(response.data)
  } catch (error) {
    throw new Error(
      getTimezoneErrorMessage(error, 'Unable to load your time zone right now.'),
    )
  }
}

/** Admin only. `null` goes back to the default for the merchant's market. */
export async function updateMerchantTimezone(
  timezone: string | null,
): Promise<MerchantTimezone> {
  try {
    const response = await axiosInstance.patch(
      TIMEZONE_PATH,
      { timezone },
      { headers: getPortalAuthHeaders() },
    )
    return merchantTimezoneSchema.parse(response.data)
  } catch (error) {
    throw new Error(
      getTimezoneErrorMessage(error, 'Unable to update your time zone right now.'),
    )
  }
}
