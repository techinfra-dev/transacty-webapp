/**
 * Central market and rail visibility rules for the Merchant Portal frontend.
 *
 * Markets and rails hidden here are excluded from active market discovery,
 * wallets, overviews, fees, services, payout flows, and rail filter options,
 * while read-only historical transaction formatters and reconciliation stay intact.
 */
export const HIDDEN_PORTAL_MARKETS = new Set<string>(['india'])

export const HIDDEN_PORTAL_RAILS = new Set<string>([
  'india',
  'h2h',
  'cpg',
])

function tokenizeIdentifier(value: string | null | undefined): string[] {
  const normalized = (value ?? '').trim().toLowerCase()
  if (!normalized) {
    return []
  }
  return normalized.split(/[^a-z0-9]+/).filter(Boolean)
}

export function isMarketHidden(market: string | null | undefined): boolean {
  const tokens = tokenizeIdentifier(market)
  return tokens.some((token) => HIDDEN_PORTAL_MARKETS.has(token))
}

export function isMarketVisible(market: string | null | undefined): boolean {
  return !isMarketHidden(market)
}

export function isRailOrServiceHidden(
  value: string | null | undefined,
): boolean {
  const tokens = tokenizeIdentifier(value)
  return tokens.some((token) => HIDDEN_PORTAL_RAILS.has(token))
}

export function isPortalServiceVisible(service: {
  id?: string | null
  code?: string | null
  name?: string | null
  displayName?: string | null
  market?: string | null
  rail?: string | null
}): boolean {
  return !(
    isRailOrServiceHidden(service.market) ||
    isRailOrServiceHidden(service.rail) ||
    isRailOrServiceHidden(service.code) ||
    isRailOrServiceHidden(service.id) ||
    isMarketHidden(service.name) ||
    isMarketHidden(service.displayName)
  )
}

export function isFeeScheduleVisible(item: {
  id?: string | null
  source?: string | null
  market?: string | null
  rail?: string | null
  currency?: string | null
}): boolean {
  if (item.currency?.trim().toUpperCase() === 'INR') {
    return false
  }
  return !(
    isRailOrServiceHidden(item.market) ||
    isRailOrServiceHidden(item.rail) ||
    isRailOrServiceHidden(item.id) ||
    isRailOrServiceHidden(item.source)
  )
}

export function isMoneyRailOverviewVisible(rail: {
  market?: string | null
  displayName?: string | null
  capabilities?: {
    payinPath?: string | null
    payoutPath?: string | null
    statusPath?: string | null
  } | null
}): boolean {
  return !(
    isRailOrServiceHidden(rail.market) ||
    isMarketHidden(rail.displayName) ||
    isRailOrServiceHidden(rail.capabilities?.payinPath) ||
    isRailOrServiceHidden(rail.capabilities?.payoutPath) ||
    isRailOrServiceHidden(rail.capabilities?.statusPath)
  )
}
