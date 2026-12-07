import type { BalanceResponse, BalanceWalletItem } from '../services/balanceSchemas.ts'
import type { PortalMarketRow } from '../services/marketSchemas.ts'
import { getCurrencyFullName } from '../../../utils/currencyNames.ts'
import { isBangladeshRailPausedForWallet } from './bangladeshRailPause.ts'
import { isMarketHidden, isMarketVisible } from './marketVisibility.ts'
import {
  MARKET_ORDER,
  getMarketDisplayName,
  isLiveOnlyMarket,
  normalizeMarketKey,
  sortMarkets,
  stripMarketCurrencySuffix,
  uniqueInPreferredOrder,
} from './marketDisplayUtils.ts'

/** INR pockets are never shown as standalone merchant balance cards. */
export const HIDDEN_WALLET_CURRENCIES = new Set(['INR'])

export const INDIA_PORTAL_SETTLEMENT_CURRENCY = 'USDT'

export function isVisibleCurrency(currency: string | null | undefined) {
  const code = (currency ?? '').trim().toUpperCase()
  return !HIDDEN_WALLET_CURRENCIES.has(code)
}

export function isVisibleWallet(
  wallet: Pick<BalanceWalletItem, 'currency'> & {
    market?: string | null
    region?: string | null
    displayLabel?: string | null
    regionLabel?: string | null
    label?: string | null
  },
) {
  if (!isVisibleCurrency(wallet.currency)) {
    return false
  }
  return !(
    isMarketHidden(wallet.market) ||
    isMarketHidden(wallet.region) ||
    isMarketHidden(wallet.displayLabel) ||
    isMarketHidden(wallet.regionLabel) ||
    isMarketHidden(wallet.label)
  )
}

export function filterVisibleWallets(items: BalanceWalletItem[]) {
  return items.filter(isVisibleWallet)
}

export function getVisibleSettlementCurrencies(
  market: string | null | undefined,
  currencies: string[],
) {
  const visible = currencies
    .map((currency) => currency.trim().toUpperCase())
    .filter((currency) => !HIDDEN_WALLET_CURRENCIES.has(currency))

  if (market === 'india') {
    return visible.filter((currency) => currency === INDIA_PORTAL_SETTLEMENT_CURRENCY)
  }

  if (market === 'pyusd') {
    const pyusdCodes = visible.filter(
      (currency) =>
        currency === 'PYUSD' ||
        currency === 'PYUSD-USDC' ||
        currency.startsWith('PYUSD'),
    )
    return pyusdCodes.length > 0 ? pyusdCodes : ['PYUSD-USDC']
  }

  return visible
}

export function formatVisibleWalletCurrencies(wallets: BalanceWalletItem[]) {
  return filterVisibleWallets(wallets)
    .map((wallet) => wallet.currency.trim().toUpperCase())
    .join(', ')
}

export function isSyntheticWalletId(id: string) {
  return id.startsWith('market:')
}

export function canUseWalletForTransactions(wallet: BalanceWalletItem) {
  return wallet.walletActivated === true && !isSyntheticWalletId(wallet.id)
}

export function findBalanceWalletItem(
  balance: BalanceResponse | undefined,
  walletId: string,
): BalanceWalletItem | undefined {
  const item = balance?.items.find((wallet) => wallet.id === walletId)
  return item && isVisibleWallet(item) ? item : undefined
}

export function findBalanceWalletItemByCurrency(
  balance: BalanceResponse | undefined,
  currency: string,
): BalanceWalletItem | undefined {
  const code = currency.trim().toUpperCase()
  const item = balance?.items.find(
    (wallet) => wallet.currency.trim().toUpperCase() === code,
  )
  return item && isVisibleWallet(item) ? item : undefined
}

export function getWalletDisplayLabel(
  wallet: Pick<
    BalanceWalletItem,
    'currency' | 'displayLabel' | 'regionLabel' | 'label' | 'market' | 'region'
  >,
) {
  const marketKey = normalizeMarketKey(wallet.market ?? wallet.region)
  if (marketKey) {
    return getMarketDisplayName(marketKey)
  }

  const apiLabel =
    wallet.displayLabel?.trim() ||
    wallet.regionLabel?.trim() ||
    wallet.label?.trim() ||
    ''
  if (apiLabel) {
    return stripMarketCurrencySuffix(apiLabel) || apiLabel
  }

  const code = wallet.currency.trim().toUpperCase()
  if (code === 'BRL') {
    return 'Brazil'
  }
  return getCurrencyFullName(wallet.currency)
}

export function getWalletUpdatedAt(wallet: BalanceWalletItem) {
  return wallet.lastUpdated || wallet.updatedAt || wallet.createdAt || ''
}

export function isWalletActivated(wallet: BalanceWalletItem) {
  return wallet.walletActivated === true
}

/** Paused rails, suspended pockets, or non-active activation — sink these after usable wallets. */
export function isWalletUnavailableOrDown(
  wallet: Pick<
    BalanceWalletItem,
    'currency' | 'market' | 'region' | 'status' | 'activationStatus' | 'blockers'
  >,
) {
  if (isBangladeshRailPausedForWallet(wallet)) {
    return true
  }

  const activation = wallet.activationStatus
  if (
    activation === 'not_enabled' ||
    activation === 'pending_kyb' ||
    activation === 'suspended'
  ) {
    return true
  }

  const status = (wallet.status ?? '').trim().toLowerCase()
  return (
    status === 'unavailable' ||
    status === 'inactive' ||
    status === 'suspended' ||
    status === 'disabled' ||
    status === 'paused' ||
    status === 'blocked' ||
    status.includes('unavailable')
  )
}

export function sortWalletsUnavailableLast<T extends BalanceWalletItem>(
  wallets: T[],
): T[] {
  return [...wallets].sort((a, b) => {
    const aDown = isWalletUnavailableOrDown(a) ? 1 : 0
    const bDown = isWalletUnavailableOrDown(b) ? 1 : 0
    return aDown - bDown
  })
}

function walletAddedAt(wallet: BalanceWalletItem) {
  const time = Date.parse(wallet.createdAt || wallet.updatedAt || '')
  return Number.isFinite(time) ? time : 0
}

/** Newest pockets first so a just-added wallet is visible. Unavailable stay last. */
export function sortWalletsNewestFirst<T extends BalanceWalletItem>(
  wallets: T[],
): T[] {
  return [...wallets].sort((a, b) => {
    const aDown = isWalletUnavailableOrDown(a) ? 1 : 0
    const bDown = isWalletUnavailableOrDown(b) ? 1 : 0
    if (aDown !== bDown) {
      return aDown - bDown
    }
    return walletAddedAt(b) - walletAddedAt(a)
  })
}

export function getActivatedWallets(
  balance: BalanceResponse | undefined,
): BalanceWalletItem[] {
  return sortWalletsUnavailableLast(
    filterVisibleWallets(balance?.items ?? []).filter(isWalletActivated),
  )
}

export function getCatalogWallets(
  balance: BalanceResponse | undefined,
): BalanceWalletItem[] {
  return filterVisibleWallets(balance?.items ?? [])
}

export function groupWalletsByMarket(items: BalanceWalletItem[]) {
  const grouped = new Map<string, BalanceWalletItem[]>()
  for (const item of filterVisibleWallets(items)) {
    const market = (item.market ?? item.region ?? 'other').trim().toLowerCase()
    const list = grouped.get(market) ?? []
    list.push(item)
    grouped.set(market, list)
  }
  const ordered = uniqueInPreferredOrder(grouped.keys())
  if (grouped.has('other')) {
    ordered.push('other')
  }
  return ordered.map((market) => ({
    market,
    items: grouped.get(market) ?? [],
  }))
}

export function getWalletMarket(
  wallet: Pick<BalanceWalletItem, 'market' | 'region'>,
): string | null {
  const market = (wallet.market ?? '').trim().toLowerCase()
  if (market && market !== 'other') {
    return market
  }
  const region = (wallet.region ?? '').trim().toLowerCase()
  if (region && region !== 'other') {
    return region
  }
  return null
}

export type CatalogWalletAction =
  | 'request_access'
  | 'pending_review'
  | 'complete_kyc'
  | 'suspended'
  | 'provisioning'
  | 'switch_to_live'
  | 'none'

export type MarketWalletAction = CatalogWalletAction

function resolveMarketEntitlement(
  wallet: BalanceWalletItem,
  market: PortalMarketRow | undefined,
) {
  return market?.entitlementStatus ?? wallet.entitlementStatus ?? 'disabled'
}

function resolveMarketKyb(
  wallet: BalanceWalletItem,
  market: PortalMarketRow | undefined,
) {
  return market?.kybStatus ?? wallet.kybStatus ?? 'not_started'
}

export function getCatalogWalletAction(
  wallet: BalanceWalletItem,
  market: PortalMarketRow | undefined,
): CatalogWalletAction {
  if (isWalletActivated(wallet)) {
    return 'none'
  }

  const entitlement = resolveMarketEntitlement(wallet, market)
  const kyb = resolveMarketKyb(wallet, market)
  const activationStatus = wallet.activationStatus ?? 'not_enabled'

  if (entitlement === 'suspended' || activationStatus === 'suspended') {
    return 'suspended'
  }
  // Live-only rails have no test pocket, so approved access still reads as
  // not-enabled here. Point at the environment switch instead of a re-request.
  if (
    entitlement === 'approved' &&
    isLiveOnlyMarket(market?.market ?? getWalletMarket(wallet))
  ) {
    return kyb === 'verified' ? 'switch_to_live' : 'complete_kyc'
  }
  if (entitlement === 'disabled' || activationStatus === 'not_enabled') {
    return 'request_access'
  }
  if (entitlement === 'requested' || entitlement === 'kyb_in_review') {
    return 'pending_review'
  }
  if (entitlement === 'approved' && kyb !== 'verified') {
    return 'complete_kyc'
  }
  if (activationStatus === 'pending_kyb') {
    return 'complete_kyc'
  }
  if (
    entitlement === 'approved' &&
    kyb === 'verified' &&
    activationStatus === 'active'
  ) {
    return 'provisioning'
  }

  return 'none'
}

export function getInactiveCatalogWallets(catalog: BalanceWalletItem[]) {
  return filterVisibleWallets(catalog).filter((item) => !isWalletActivated(item))
}

export type AddWalletCatalogGroup = {
  market: string | null
  marketRow: PortalMarketRow | undefined
  wallets: BalanceWalletItem[]
  action: CatalogWalletAction
}

export function getAddWalletCatalogGroups(
  markets: PortalMarketRow[],
  catalog: BalanceWalletItem[],
): AddWalletCatalogGroup[] {
  const marketById = new Map(markets.map((row) => [row.market, row]))
  const inactive = getInactiveCatalogWallets(catalog)
  const byMarket = new Map<string, BalanceWalletItem[]>()
  const withoutMarket: BalanceWalletItem[] = []

  for (const wallet of inactive) {
    const marketKey = getWalletMarket(wallet)
    if (!marketKey) {
      withoutMarket.push(wallet)
      continue
    }
    const list = byMarket.get(marketKey) ?? []
    list.push(wallet)
    byMarket.set(marketKey, list)
  }

  const groups: AddWalletCatalogGroup[] = []
  const catalogOrder = uniqueInPreferredOrder([
    ...MARKET_ORDER,
    ...markets.map((row) => row.market),
    ...byMarket.keys(),
  ])

  for (const marketKey of catalogOrder) {
    if (!isMarketVisible(marketKey)) {
      continue
    }
    const wallets = byMarket.get(marketKey) ?? []
    const marketRow = marketById.get(marketKey)

    if (wallets.length === 0) {
      if (!marketRow) {
        continue
      }
      const action = getEntitlementOnlyAction(marketRow)
      if (action === 'none') {
        continue
      }
      groups.push({
        market: marketKey,
        marketRow,
        wallets: [],
        action,
      })
      continue
    }

    const action = marketRow
      ? getMarketWalletAction(marketRow, catalog)
      : wallets
          .map((wallet) => getCatalogWalletAction(wallet, undefined))
          .find((value) => value !== 'none') ?? 'none'
    if (action === 'none') {
      continue
    }
    groups.push({
      market: marketKey,
      marketRow,
      wallets,
      action,
    })
  }

  for (const wallet of withoutMarket) {
    const action = getCatalogWalletAction(wallet, undefined)
    if (action === 'none') {
      continue
    }
    groups.push({
      market: null,
      marketRow: undefined,
      wallets: [wallet],
      action,
    })
  }

  return groups
}

export function getAddWalletCatalogRows(
  markets: PortalMarketRow[],
  catalog: BalanceWalletItem[],
) {
  return getAddWalletCatalogGroups(markets, catalog).flatMap((group) =>
    group.wallets.map((wallet) => ({
      wallet,
      market: group.marketRow,
      action: group.action,
    })),
  )
}

export function getMarketWalletAction(
  market: PortalMarketRow,
  catalogItems: BalanceWalletItem[],
): CatalogWalletAction {
  const inactiveInMarket = catalogItems.filter(
    (item) =>
      getWalletMarket(item) === market.market && !isWalletActivated(item),
  )

  // Markets with no inactive catalog pocket still appear when entitlement
  // needs action (e.g. Europe requested before USDC is provisioned).
  if (inactiveInMarket.length === 0) {
    return getEntitlementOnlyAction(market)
  }

  const actions = inactiveInMarket.map((wallet) =>
    getCatalogWalletAction(wallet, market),
  )
  if (actions.every((action) => action === 'none')) {
    return 'none'
  }
  return actions.find((action) => action !== 'none') ?? 'none'
}

/** Market access without an inactive catalog pocket yet. */
export function getEntitlementOnlyAction(
  market: PortalMarketRow,
): CatalogWalletAction {
  if (market.entitlementStatus === 'suspended') {
    return 'suspended'
  }
  // Live-only rails ship no test pocket, so an approved market never has a
  // catalog row to act on. Point at the environment switch instead of letting
  // it read as a plain active market with no wallet anywhere.
  if (
    market.entitlementStatus === 'approved' &&
    isLiveOnlyMarket(market.market)
  ) {
    return market.kybStatus === 'verified' ? 'switch_to_live' : 'complete_kyc'
  }
  if (
    market.entitlementStatus === 'disabled' ||
    market.entitlementStatus === 'not_requested' ||
    market.entitlementStatus === 'rejected'
  ) {
    return 'request_access'
  }
  if (
    market.entitlementStatus === 'requested' ||
    market.entitlementStatus === 'kyb_in_review'
  ) {
    return 'pending_review'
  }
  if (market.entitlementStatus === 'approved' && market.kybStatus !== 'verified') {
    return 'complete_kyc'
  }
  // Approved + verified but the balance pocket is not up yet.
  if (
    market.entitlementStatus === 'approved' &&
    market.walletsProvisioned === false
  ) {
    return 'provisioning'
  }
  return 'none'
}

export function getMarketsWithWalletActions(
  markets: PortalMarketRow[],
  catalog: BalanceWalletItem[],
) {
  return getAddWalletCatalogRows(markets, catalog)
}

/** Include balance-only rails (e.g. Kenya) even if `/me/markets` has not caught up. */
export function mergeCatalogMarkets(
  markets: PortalMarketRow[],
  catalog: BalanceWalletItem[],
): PortalMarketRow[] {
  const byId = new Map(
    markets
      .filter((row) => isMarketVisible(row.market))
      .map((row) => [row.market, row]),
  )

  for (const wallet of catalog) {
    const key = getWalletMarket(wallet)
    if (!key || !isMarketVisible(key) || byId.has(key)) {
      continue
    }
    byId.set(key, {
      market: key,
      displayName:
        wallet.displayLabel?.trim() ||
        wallet.regionLabel?.trim() ||
        undefined,
      entitlementStatus: wallet.entitlementStatus ?? 'disabled',
      kybStatus: wallet.kybStatus ?? 'not_started',
      activationStatus: wallet.activationStatus ?? undefined,
      settlementCurrencies: [wallet.currency],
      requestedAt: null,
      approvedAt: null,
      unlockReason: wallet.unlockReason,
      blockers: wallet.blockers,
    })
  }

  return sortMarkets([...byId.values()])
}
