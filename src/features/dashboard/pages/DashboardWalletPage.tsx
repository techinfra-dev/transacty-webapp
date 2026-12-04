import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { LoadingSpinner } from '../../../components/ui/LoadingSpinner.tsx'
import { usePortalRole } from '../../../hooks/usePortalRole.ts'
import { useUiPreferencesStore } from '../../../store/uiPreferencesStore.ts'
import { BrazilPixPayinDialog } from '../components/BrazilPixPayinDialog.tsx'
import { KenyaMpesaCollectDialog } from '../components/KenyaMpesaCollectDialog.tsx'
import { VietnamPayinDialog } from '../components/VietnamPayinDialog.tsx'
import { NgnVirtualAccountDialog } from '../components/NgnVirtualAccountDialog.tsx'
import { WalletActivityTable } from '../components/wallet/WalletActivityTable.tsx'
import { WalletOverviewCard } from '../components/wallet/WalletOverviewCard.tsx'
import { useBalanceQuery } from '../hooks/useBalanceQuery.ts'
import { usePortalEnvironmentStore } from '../../../store/portalEnvironmentStore.ts'
import {
  KENYA_LIVE_ONLY_ENVIRONMENT,
  isKenyaWallet as isKenyaKesWallet,
} from '../utils/kenyaMarket.ts'
import { isVietnamWallet as isVietnamVndWallet } from '../utils/vietnamMarket.ts'
import {
  getActivatedWallets,
  getWalletDisplayLabel,
  sortWalletsNewestFirst,
} from '../utils/balanceWalletUtils.ts'
import { isPayoutSupportedWallet } from '../components/payouts/payoutConstants.ts'
import { resolveWalletTransactionRail } from '../utils/transactionRailUtils.ts'
import {
  BANGLADESH_RAIL_PAUSE_COPY,
  isBangladeshRailPausedForWallet,
} from '../utils/bangladeshRailPause.ts'

const outlineBtn = 'dash-btn-outline'

function isPyusdSettlementWallet(wallet: {
  currency: string
  market?: string | null
  region?: string | null
}) {
  const code = wallet.currency.trim().toUpperCase()
  const market = (wallet.market ?? wallet.region ?? '').trim().toLowerCase()
  return (
    market === 'pyusd' ||
    code === 'PYUSD' ||
    code === 'PYUSD-USDC' ||
    code.startsWith('PYUSD')
  )
}

function isBrazilBrlWallet(wallet: {
  currency: string
  market?: string | null
  region?: string | null
}) {
  const code = wallet.currency.trim().toUpperCase()
  const market = (wallet.market ?? wallet.region ?? '').trim().toLowerCase()
  return market === 'brazil' || code === 'BRL'
}

function isNigeriaNgnWallet(wallet: {
  currency: string
  market?: string | null
  region?: string | null
}) {
  const code = wallet.currency.trim().toUpperCase()
  const market = (wallet.market ?? wallet.region ?? '').trim().toLowerCase()
  return market === 'nigeria' || code === 'NGN'
}

function isCanadaCadWallet(wallet: {
  currency: string
  market?: string | null
  region?: string | null
}) {
  const code = wallet.currency.trim().toUpperCase()
  const market = (wallet.market ?? wallet.region ?? '').trim().toLowerCase()
  return market === 'canada' || code === 'CAD'
}

export function DashboardWalletPage() {
  const { walletId } = useParams({ from: '/dashboard/wallets/$walletId' })
  const { va } = useSearch({ from: '/dashboard/wallets/$walletId' })
  const navigate = useNavigate()
  const { canWriteMoney } = usePortalRole()
  const areBalancesHidden = useUiPreferencesStore(
    (state) => state.areBalancesHidden,
  )
  const toggleBalancesVisibility = useUiPreferencesStore(
    (state) => state.toggleBalancesVisibility,
  )
  const [isPixPayinOpen, setIsPixPayinOpen] = useState(false)
  const [isKeCollectOpen, setIsKeCollectOpen] = useState(false)
  const [isVnPayinOpen, setIsVnPayinOpen] = useState(false)
  const [isNgnVirtualAccountOpen, setIsNgnVirtualAccountOpen] = useState(false)
  const portalEnvironment = usePortalEnvironmentStore((state) => state.environment)

  const balanceQuery = useBalanceQuery(true)
  const wallets = balanceQuery.data
    ? sortWalletsNewestFirst(getActivatedWallets(balanceQuery.data))
    : null
  const activeWallet =
    wallets?.find((wallet) => wallet.id === walletId) ?? null
  const walletRail = resolveWalletTransactionRail(activeWallet)
  const isIndiaUsdtWallet =
    walletRail === 'india' ||
    activeWallet?.currency.trim().toUpperCase() === 'USDT'
  const isPyusdWallet = activeWallet
    ? isPyusdSettlementWallet(activeWallet)
    : false
  const isBrazilWallet = activeWallet ? isBrazilBrlWallet(activeWallet) : false
  const isNigeriaWallet = activeWallet ? isNigeriaNgnWallet(activeWallet) : false
  const isCanadaWallet = activeWallet ? isCanadaCadWallet(activeWallet) : false
  const isKenyaWallet = activeWallet ? isKenyaKesWallet(activeWallet) : false
  const isVietnamWallet = activeWallet ? isVietnamVndWallet(activeWallet) : false

  useEffect(() => {
    if (va === 'bvn' && isNigeriaWallet) {
      setIsNgnVirtualAccountOpen(true)
    }
  }, [va, isNigeriaWallet])

  const pageSubtitle = useMemo(() => {
    if (!activeWallet) {
      return 'Manage balances, quick actions, and activity for each merchant pocket.'
    }
    const code = activeWallet.currency.trim().toUpperCase()
    if (isBangladeshRailPausedForWallet(activeWallet)) {
      return `${getWalletDisplayLabel(activeWallet)} · ${BANGLADESH_RAIL_PAUSE_COPY}`
    }
    if (isIndiaUsdtWallet) {
      return `${getWalletDisplayLabel(activeWallet)} · USDT settlement pocket (customer pay-ins via API)`
    }
    if (code === 'USDC' && !isPyusdWallet) {
      return `${getWalletDisplayLabel(activeWallet)} · Europe USDC (EUR payouts only)`
    }
    if (isPyusdWallet) {
      return `${getWalletDisplayLabel(activeWallet)} · PYUSD collects → PYUSD USDC settles`
    }
    if (isBrazilWallet) {
      return `${getWalletDisplayLabel(activeWallet)} · Brazil PIX settlement pocket`
    }
    if (isNigeriaWallet) {
      return `${getWalletDisplayLabel(activeWallet)} · permanent virtual account · NGN bank payouts`
    }
    if (isCanadaWallet) {
      return `${getWalletDisplayLabel(activeWallet)} · CAD bank / Interac / bill payouts`
    }
    if (isKenyaWallet) {
      return `${getWalletDisplayLabel(activeWallet)} · M-Pesa collect and payout`
    }
    if (isVietnamWallet) {
      return `${getWalletDisplayLabel(activeWallet)} · Bank VA / MoMo / VietQR collect · MoMo payout`
    }
    return `${getWalletDisplayLabel(activeWallet)} · ${code} merchant pocket`
  }, [
    activeWallet,
    isBrazilWallet,
    isCanadaWallet,
    isKenyaWallet,
    isVietnamWallet,
    isIndiaUsdtWallet,
    isNigeriaWallet,
    isPyusdWallet,
  ])

  if (balanceQuery.isPending) {
    return (
      <section className="app-page-enter flex min-h-[240px] items-center justify-center">
        <LoadingSpinner label="Loading wallet..." />
      </section>
    )
  }

  if (balanceQuery.isError || wallets === null) {
    return (
      <section className="app-page-enter rounded-xl border border-rose-200 bg-rose-50 p-6">
        <p className="[font-family:var(--font-body)] text-sm text-rose-800">
          Unable to load wallets. Please try again from the dashboard.
        </p>
        <Link
          to="/dashboard"
          className="dash-btn-outline mt-4 inline-flex items-center rounded-lg px-3 [font-family:var(--font-body)] text-xs"
        >
          Back to dashboard
        </Link>
      </section>
    )
  }

  if (!activeWallet) {
    return (
      <section className="dashboard-card app-page-enter max-w-lg p-6">
        <h1 className="dash-page-title">Wallet not found</h1>
        <p className="dash-page-subtitle">
          This wallet is not available in the current environment, or the link may be outdated.
        </p>
        <Link
          to="/dashboard"
          className="dash-btn-outline mt-4 inline-flex items-center rounded-lg px-3 [font-family:var(--font-body)]"
        >
          Back to dashboard
        </Link>
      </section>
    )
  }

  return (
    <section className="app-page-enter flex flex-col gap-4">
      <header className="mb-1 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="dash-page-title">Wallets</h1>
          <p className="dash-page-subtitle">{pageSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="ghost"
            className={outlineBtn}
            onClick={() => void balanceQuery.refetch()}
            disabled={balanceQuery.isRefetching}
          >
            {balanceQuery.isRefetching ? (
              <span className="inline-flex items-center gap-2">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-(--dash-fg-muted)/35 border-t-(--dash-fg-muted)" />
                Refreshing...
              </span>
            ) : (
              'Refresh balances'
            )}
          </Button>
          <Button variant="ghost" className={outlineBtn} onClick={toggleBalancesVisibility}>
            {areBalancesHidden ? 'Show balances' : 'Hide balances'}
          </Button>
          {isBrazilWallet && canWriteMoney ? (
            <Button
              variant="ghost"
              className={outlineBtn}
              onClick={() => setIsPixPayinOpen(true)}
            >
              PIX pay-in
            </Button>
          ) : null}
          {isKenyaWallet && canWriteMoney ? (
            <Button
              variant="ghost"
              className={outlineBtn}
              disabled={portalEnvironment !== KENYA_LIVE_ONLY_ENVIRONMENT}
              onClick={() => setIsKeCollectOpen(true)}
            >
              M-Pesa collect
            </Button>
          ) : null}
          {isVietnamWallet && canWriteMoney ? (
            <Button
              variant="ghost"
              className={outlineBtn}
              onClick={() => setIsVnPayinOpen(true)}
            >
              VND pay-in
            </Button>
          ) : null}
          {activeWallet && isPayoutSupportedWallet(activeWallet) ? (
            <Button
              className="dash-btn-primary"
              onClick={() => void navigate({ to: '/dashboard/payouts' })}
            >
              Request payout
            </Button>
          ) : null}
          {isNigeriaWallet ? (
            <Button
              className="dash-btn-primary"
              onClick={() => setIsNgnVirtualAccountOpen(true)}
            >
              Virtual account
            </Button>
          ) : null}
          {isPyusdWallet && canWriteMoney ? (
            <Button
              className="dash-btn-primary"
              onClick={() => void navigate({ to: '/dashboard/pyusd' })}
            >
              PYUSD checkout
            </Button>
          ) : null}
        </div>
      </header>

      <WalletOverviewCard
        wallets={wallets}
        activeWalletId={activeWallet.id}
        areBalancesHidden={areBalancesHidden}
      />

      <WalletActivityTable
        currency={activeWallet.currency}
        walletLabel={getWalletDisplayLabel(activeWallet)}
        walletRail={walletRail}
      />

      <BrazilPixPayinDialog
        isOpen={isPixPayinOpen}
        onClose={() => setIsPixPayinOpen(false)}
      />

      <KenyaMpesaCollectDialog
        isOpen={isKeCollectOpen}
        onClose={() => setIsKeCollectOpen(false)}
      />

      <VietnamPayinDialog
        isOpen={isVnPayinOpen}
        onClose={() => setIsVnPayinOpen(false)}
      />

      <NgnVirtualAccountDialog
        isOpen={isNgnVirtualAccountOpen}
        onClose={() => {
          setIsNgnVirtualAccountOpen(false)
          if (va === 'bvn') {
            void navigate({
              to: '/dashboard/wallets/$walletId',
              params: { walletId },
              search: {},
              replace: true,
            })
          }
        }}
      />

    </section>
  )
}
