import { useMemo } from 'react'
import { DropdownSelect } from '../../../../components/ui/DropdownSelect.tsx'
import { usePortalRole } from '../../../../hooks/usePortalRole.ts'
import {
  formatTimeZoneLabel as zoneLabel,
  getSupportedTimeZones,
} from '../../../../utils/merchantDateFormat.ts'
import {
  useMerchantTimezoneQuery,
  useUpdateMerchantTimezoneMutation,
} from '../../hooks/useMerchantTimezone.ts'
import { SettingsCard } from './SettingsCard.tsx'
import { settingsFieldLabelClass } from './settingsFieldUtils.ts'

/** Dropdown value for "use my market's default" (sent to the API as `null`). */
const MARKET_DEFAULT_VALUE = '__market_default__'

export function TimeZoneSettingsCard() {
  const { isAdmin } = usePortalRole()
  const timezoneQuery = useMerchantTimezoneQuery()
  const updateMutation = useUpdateMerchantTimezoneMutation()

  const current = timezoneQuery.data
  const selectedValue =
    !current || current.source !== 'merchant'
      ? MARKET_DEFAULT_VALUE
      : current.timezone

  const options = useMemo(() => {
    const defaultLabel =
      current && current.source !== 'merchant'
        ? `Default for your market — ${zoneLabel(current.timezone)}`
        : 'Default for your market'
    const zones = getSupportedTimeZones()
    // Keep a saved zone selectable even if this browser's list lacks it.
    if (current?.source === 'merchant' && !zones.includes(current.timezone)) {
      zones.unshift(current.timezone)
    }
    return [
      { label: defaultLabel, value: MARKET_DEFAULT_VALUE },
      ...zones.map((zone) => ({ label: zoneLabel(zone), value: zone })),
    ]
  }, [current])

  function handleChange(nextValue: string) {
    if (nextValue === selectedValue || updateMutation.isPending) {
      return
    }
    // Success toast is raised in the mutation hook: this card remounts as
    // soon as the zone changes, so a per-call callback would never fire.
    updateMutation.mutate(nextValue === MARKET_DEFAULT_VALUE ? null : nextValue)
  }

  return (
    <SettingsCard
      title="Time zone"
      description="Dashboard dates, statement and report date ranges, and email times use this zone, so your whole team sees the same times. The API and webhooks stay in UTC."
    >
      {timezoneQuery.isPending ? (
        <p className="settings-card-desc">Loading time zone…</p>
      ) : timezoneQuery.isError ? (
        <p className="settings-error settings-error--inline">
          {timezoneQuery.error.message}
        </p>
      ) : (
        <div className="space-y-2">
          <label className="settings-field">
            <span className={settingsFieldLabelClass}>Time zone</span>
            <DropdownSelect
              ariaLabel="Select time zone"
              options={options}
              value={selectedValue}
              onChange={handleChange}
              disabled={!isAdmin || updateMutation.isPending}
              searchable
              searchPlaceholder="Search time zones…"
              className="w-full"
            />
          </label>
          {!isAdmin ? (
            <p className="settings-card-desc">Only admins can change the time zone.</p>
          ) : null}
          {updateMutation.isPending ? (
            <p className="settings-card-desc">Saving…</p>
          ) : null}
          {updateMutation.isError ? (
            <p className="settings-error settings-error--inline">
              {updateMutation.error.message}
            </p>
          ) : null}
        </div>
      )}
    </SettingsCard>
  )
}
