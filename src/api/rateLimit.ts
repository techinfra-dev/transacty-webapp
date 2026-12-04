import { AxiosError } from 'axios'

/**
 * Rate-limit (429) helpers.
 *
 * Two independent limiters can produce a 429 (see FRONTEND_RATE_LIMITS.md §2
 * and FRONTEND_SECURITY_UPDATE.md §C):
 *  - per IP, on auth routes (30 / 15 min) and everything else (100 / min)
 *  - per account, on failed sign-ins and wrong authenticator codes
 *
 * Both carry a `Retry-After` header in seconds and a ready-to-show `message`.
 * Prefer the server's message; fall back to one built from `Retry-After`.
 */

/** Longest we will silently hold a request before an automatic retry. */
export const MAX_AUTO_RETRY_SECONDS = 10

export function isRateLimitError(error: unknown): error is AxiosError {
  return error instanceof AxiosError && error.response?.status === 429
}

/** Seconds from the `Retry-After` header, when present and sane. */
export function getRetryAfterSeconds(error: unknown): number | null {
  if (!(error instanceof AxiosError) || !error.response) {
    return null
  }
  const raw = error.response.headers?.['retry-after']
  if (raw === undefined || raw === null) {
    return null
  }
  const seconds = Number(String(raw).trim())
  if (!Number.isFinite(seconds) || seconds < 0) {
    return null
  }
  return Math.ceil(seconds)
}

/** "23 seconds" / "15 minutes" — whole units, no false precision. */
export function formatRetryAfterLabel(seconds: number): string {
  if (seconds < 60) {
    const whole = Math.max(1, seconds)
    return `${whole} second${whole === 1 ? '' : 's'}`
  }
  const minutes = Math.ceil(seconds / 60)
  return `${minutes} minute${minutes === 1 ? '' : 's'}`
}

/**
 * Message to show for a 429. Uses the server's `message` when it has one,
 * since it is already written for the user.
 */
export function getRateLimitMessage(
  error: unknown,
  fallback = 'Too many requests, please wait a moment.',
): string {
  if (error instanceof AxiosError && error.response?.data) {
    const data = error.response.data as { message?: unknown }
    if (typeof data.message === 'string' && data.message.trim().length > 0) {
      return data.message.trim()
    }
  }
  const seconds = getRetryAfterSeconds(error)
  if (seconds !== null) {
    return `Too many attempts, try again in ${formatRetryAfterLabel(seconds)}.`
  }
  return fallback
}

/**
 * Whether a 429 may be retried automatically.
 *
 * A long `Retry-After` (a 15-minute lockout) must not hold the request open —
 * the user is told to come back instead.
 */
export function canAutoRetry(error: unknown): boolean {
  const seconds = getRetryAfterSeconds(error)
  return seconds !== null && seconds <= MAX_AUTO_RETRY_SECONDS
}
