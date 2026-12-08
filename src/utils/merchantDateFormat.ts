import { getMerchantTimeZone } from '../store/merchantTimezoneStore.ts'

/** True when `Intl` accepts the zone (guards against a bad value from the API). */
export function isValidTimeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
    return true
  } catch {
    return false
  }
}

/** The zone to format in: an explicit zone, else the merchant's, else the browser's. */
function resolveTimeZone(timeZone?: string | null) {
  const zone = timeZone ?? getMerchantTimeZone()
  return zone && isValidTimeZone(zone) ? zone : undefined
}

/**
 * Add the merchant's time zone to `Intl` date options. Use with
 * `toLocaleString` / `toLocaleDateString` / `toLocaleTimeString` so API
 * timestamps (UTC) display in the merchant's zone.
 */
export function inMerchantZone(
  options: Intl.DateTimeFormatOptions = {},
  timeZone?: string | null,
): Intl.DateTimeFormatOptions {
  const zone = resolveTimeZone(timeZone)
  return zone ? { ...options, timeZone: zone } : options
}

/**
 * `{ timeZone }` for the merchant's zone, or `{}` before it loads. Spread into
 * date options: `date.toLocaleString('en-US', { ...merchantTimeZoneOption(), month: 'short' })`.
 */
export function merchantTimeZoneOption(): Pick<Intl.DateTimeFormatOptions, 'timeZone'> {
  const zone = resolveTimeZone()
  return zone ? { timeZone: zone } : {}
}

/** Calendar day (YYYY-MM-DD) of an instant, in the merchant's zone. */
export function toMerchantDateKey(date: Date, timeZone?: string | null) {
  const parts = new Intl.DateTimeFormat(
    'en-CA',
    inMerchantZone({ year: 'numeric', month: '2-digit', day: '2-digit' }, timeZone),
  ).formatToParts(date)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** Today (YYYY-MM-DD) in the merchant's zone, for date pickers and defaults. */
export function getMerchantToday(timeZone?: string | null) {
  return toMerchantDateKey(new Date(), timeZone)
}

/**
 * Shift a YYYY-MM-DD calendar day by whole days. Pure calendar arithmetic
 * (done in UTC), so it is not affected by DST or the viewer's zone.
 */
export function addDaysToDateKey(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** Format a YYYY-MM-DD calendar day as a label, e.g. "Dec 4". */
export function formatDateKey(
  dateKey: string,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' },
) {
  return new Date(`${dateKey}T12:00:00Z`).toLocaleDateString('en-US', {
    ...options,
    timeZone: 'UTC',
  })
}

/** Offset label for a zone at a given instant, e.g. "UTC+6" or "UTC−3:30". */
export function getTimeZoneOffsetLabel(timeZone: string, at: Date = new Date()) {
  if (!isValidTimeZone(timeZone)) {
    return ''
  }
  const name =
    new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' })
      .formatToParts(at)
      .find((part) => part.type === 'timeZoneName')?.value ?? ''
  // `shortOffset` gives "GMT+6", and "GMT" or "GMT+0" for UTC.
  const label = name.replace(/^GMT/, 'UTC')
  return label === 'UTC+0' ? 'UTC' : label
}

/** "Asia/Dhaka" → "Asia/Dhaka (UTC+6)". */
export function formatTimeZoneLabel(timeZone: string) {
  const offset = getTimeZoneOffsetLabel(timeZone)
  const name = timeZone.replace(/_/g, ' ')
  return offset && offset !== name ? `${name} (${offset})` : name
}

/** All IANA zones the browser knows, with UTC first. */
export function getSupportedTimeZones(): string[] {
  const intl = Intl as typeof Intl & {
    supportedValuesOf?: (key: 'timeZone') => string[]
  }
  const zones = intl.supportedValuesOf?.('timeZone') ?? []
  return ['UTC', ...zones.filter((zone) => zone !== 'UTC')]
}
