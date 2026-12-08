import {
  formatDateKey,
  formatTimeZoneLabel,
} from '../../../../utils/merchantDateFormat.ts'

/** "2026-12-01T00:00:00+06:00" → "Dec 1, 2026" (the local calendar day as sent). */
function formatLocalDay(localTimestamp: string | undefined) {
  const dateKey = localTimestamp?.slice(0, 10)
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return null
  }
  return formatDateKey(dateKey, { month: 'short', day: 'numeric', year: 'numeric' })
}

/**
 * The period a statement/report covers, from the API's `fromLocal` / `toLocal`,
 * and the time zone its dates are in.
 */
export function ReportPeriodCaption({
  fromLocal,
  toLocal,
  timeZone,
}: {
  fromLocal?: string
  toLocal?: string
  timeZone?: string
}) {
  const from = formatLocalDay(fromLocal)
  const to = formatLocalDay(toLocal)
  if (!from || !to) {
    return null
  }

  return (
    <p className="settings-card-desc">
      {from === to ? from : `${from} – ${to}`}, whole days
      {timeZone ? ` in ${formatTimeZoneLabel(timeZone)}` : ''}. All times below are
      in this zone.
    </p>
  )
}
