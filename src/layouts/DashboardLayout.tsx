import { useQueryClient } from '@tanstack/react-query'
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { LoadingSpinner } from '../components/ui/LoadingSpinner.tsx'
import { useMerchantTimezoneQuery } from '../features/dashboard/hooks/useMerchantTimezone.ts'
import { useMerchantTimezoneStore } from '../store/merchantTimezoneStore.ts'
import { isValidTimeZone } from '../utils/merchantDateFormat.ts'
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { Button } from '../components/ui/Button.tsx'
import { Dialog } from '../components/ui/Dialog.tsx'
import { TestModeBanner } from '../components/ui/TestModeBanner.tsx'
import { SwitchToLiveDialog } from '../features/dashboard/components/SwitchToLiveDialog.tsx'
import { TransactionDetailDialog } from '../features/dashboard/components/transactions/TransactionDetailDialog.tsx'
import { useTransactionDetailQuery } from '../features/dashboard/hooks/useTransactionsQueries.ts'
import {
  LogoutUnavailableError,
  logout,
} from '../features/auth/services/authService.ts'
import { AccountBlockedNotice } from '../features/dashboard/components/AccountBlockedNotice.tsx'
import { AccountUnderReviewScreen } from '../features/dashboard/components/AccountUnderReviewScreen.tsx'
import { useAuthNoticeStore } from '../store/authNoticeStore.ts'
import { useAppToastStore } from '../store/appToastStore.ts'
import { Toast } from '../components/ui/Toast.tsx'
import { useAccountBlockStore } from '../store/accountBlockStore.ts'
import { PortalStepUpDialog } from '../features/auth/components/PortalStepUpDialog.tsx'
import { PayoutPinDialog } from '../features/auth/components/PayoutPinDialog.tsx'
import { useProfileQuery } from '../features/dashboard/hooks/useProfileQuery.ts'
import { KycActivationModal } from '../features/kyc/components/KycActivationModal.tsx'
import { useKycDialogStore } from '../store/kycDialogStore.ts'
import { useTransactionDetailModalStore } from '../store/transactionDetailModalStore.ts'
import {
  clearAuthSession,
  getAuthUser,
  markMfaEnrolledInSession,
  markPayoutPinConfiguredInSession,
  subscribeToAuthSessionUpdates,
  updateAuthSessionUser,
} from '../features/auth/services/authSession.ts'
import {
  hydratePortalEnvironmentForUser,
  usePortalEnvironmentStore,
} from '../store/portalEnvironmentStore.ts'
import type { PortalEnvironment } from '../types/portalEnvironment.ts'
import { useInactivityLogout } from '../hooks/useInactivityLogout.ts'
import { invalidatePortalQueries } from '../utils/invalidatePortalQueries.ts'
import { DashboardOutletHeader } from '../components/layout/DashboardOutletHeader.tsx'
import {
  DashboardSidebarLogo,
  DashboardSidebarNav,
} from '../components/layout/DashboardSidebarNav.tsx'
import { useUiPreferencesStore } from '../store/uiPreferencesStore.ts'

const MOBILE_NAV_ANIMATION_MS = 280

function MobileNavCloseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

export function DashboardLayout() {
  const queryClient = useQueryClient()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const portalEnvironment = usePortalEnvironmentStore((state) => state.environment)
  const setPortalEnvironment = usePortalEnvironmentStore(
    (state) => state.setEnvironment,
  )
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const accountBlockKind = useAccountBlockStore((state) => state.kind)
  const appToastMessage = useAppToastStore((state) => state.message)
  const appToastVariant = useAppToastStore((state) => state.variant)
  const clearAppToast = useAppToastStore((state) => state.clearToast)
  const isSidebarCollapsed = useUiPreferencesStore(
    (state) => state.isDashboardSidebarCollapsed,
  )
  const toggleSidebar = useUiPreferencesStore(
    (state) => state.toggleDashboardSidebar,
  )
  const [isMobileNavMounted, setIsMobileNavMounted] = useState(false)
  const [isMobileNavClosing, setIsMobileNavClosing] = useState(false)
  const isMobileNavOpen = isMobileNavMounted && !isMobileNavClosing

  function openMobileNav() {
    setIsMobileNavClosing(false)
    setIsMobileNavMounted(true)
  }

  function closeMobileNav() {
    if (!isMobileNavMounted || isMobileNavClosing) {
      return
    }
    setIsMobileNavClosing(true)
  }
  const [isLiveSwitchConfirmOpen, setIsLiveSwitchConfirmOpen] = useState(false)
  const [pendingEnvironment, setPendingEnvironment] =
    useState<PortalEnvironment | null>(null)
  const [authUser, setAuthUser] = useState(() => getAuthUser())
  const isKycModalOpen = useKycDialogStore((state) => state.isOpen)
  const openKycDialog = useKycDialogStore((state) => state.openDialog)
  const closeKycDialog = useKycDialogStore((state) => state.closeDialog)
  const selectedTransactionId = useTransactionDetailModalStore(
    (state) => state.selectedTransactionId,
  )
  const closeTransactionDetail = useTransactionDetailModalStore(
    (state) => state.closeTransactionDetail,
  )
  const transactionDetailQuery = useTransactionDetailQuery(selectedTransactionId)

  const navigate = useNavigate()
  const profileQuery = useProfileQuery(Boolean(authUser))

  // Dates across the dashboard are shown in the merchant's time zone. Pages
  // render once it is known (or failed to load → browser zone), and remount
  // when an admin changes it so every formatter picks up the new zone.
  const timezoneQuery = useMerchantTimezoneQuery(Boolean(authUser))
  const merchantTimeZone = useMerchantTimezoneStore((state) => state.timeZone)
  const setMerchantTimeZone = useMerchantTimezoneStore((state) => state.setTimeZone)
  const rawLoadedTimeZone = timezoneQuery.data?.timezone ?? null
  const loadedTimeZone =
    rawLoadedTimeZone && isValidTimeZone(rawLoadedTimeZone)
      ? rawLoadedTimeZone
      : null
  useLayoutEffect(() => {
    setMerchantTimeZone(loadedTimeZone)
  }, [loadedTimeZone, setMerchantTimeZone])
  useEffect(() => () => setMerchantTimeZone(null), [setMerchantTimeZone])
  // Wait until the store holds the loaded zone, so pages mount once with it.
  const isTimeZoneReady =
    !authUser ||
    timezoneQuery.isError ||
    (timezoneQuery.isSuccess && merchantTimeZone === loadedTimeZone)

  const hasSubmittedBusinessProfile =
    profileQuery.data?.businessProfile?.status === 'submitted'
  const isKycPending = profileQuery.data?.kycStatus === 'pending'
  const isKycRejected = profileQuery.data?.kycStatus === 'rejected'
  const isKycVerified = profileQuery.data?.kycStatus === 'verified'
  const isBusinessVerified = profileQuery.data?.businessProfile?.status === 'verified'
  const isFullyVerified = isKycVerified && isBusinessVerified
  const showKycPendingBanner =
    !isFullyVerified && hasSubmittedBusinessProfile && isKycPending
  const showActivationBanner =
    !isFullyVerified &&
    !showKycPendingBanner &&
    (authUser?.needsActivation || isKycRejected)
  const showMfaPendingBanner =
    profileQuery.data?.mfaPendingSetup === true &&
    !pathname.includes('/dashboard/settings')

  useEffect(() => {
    const unsubscribe = subscribeToAuthSessionUpdates(() => {
      setAuthUser(getAuthUser())
    })
    return unsubscribe
  }, [])

  const hasProfileData = Boolean(profileQuery.data)
  const profileMfaEnabled = profileQuery.data?.mfaEnabled
  const profilePayoutPinConfigured = profileQuery.data?.payoutPinConfigured
  const profilePayoutPinSetupRequired = profileQuery.data?.payoutPinSetupRequired
  const profileRole = profileQuery.data?.role
  const profileMerchantSlug = profileQuery.data?.merchantSlug
  const profileKycStatus = profileQuery.data?.kycStatus

  useEffect(() => {
    if (!hasProfileData) {
      return
    }
    const user = getAuthUser()
    if (!user) {
      return
    }
    if (profileMfaEnabled && (!user.mfaEnabled || user.mfaSetupRequired)) {
      markMfaEnrolledInSession()
    }
    if (
      profilePayoutPinConfigured &&
      (!user.payoutPinConfigured || user.payoutPinSetupRequired)
    ) {
      markPayoutPinConfiguredInSession()
    } else if (
      typeof profilePayoutPinSetupRequired === 'boolean' &&
      profilePayoutPinSetupRequired !== user.payoutPinSetupRequired
    ) {
      updateAuthSessionUser({
        payoutPinSetupRequired: profilePayoutPinSetupRequired,
        payoutPinConfigured: profilePayoutPinConfigured,
      })
    }
    // Role can change server-side; stale roles would leave money UI visible.
    if (
      profileRole !== undefined &&
      (profileRole !== user.role || profileMerchantSlug !== user.merchantSlug)
    ) {
      updateAuthSessionUser({
        role: profileRole,
        merchantSlug: profileMerchantSlug,
      })
    }
  }, [
    hasProfileData,
    profileMfaEnabled,
    profilePayoutPinConfigured,
    profilePayoutPinSetupRequired,
    profileRole,
    profileMerchantSlug,
  ])

  useEffect(() => {
    closeMobileNav()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- close drawer when route changes
  }, [pathname])

  useEffect(() => {
    if (!isMobileNavClosing) {
      return
    }
    const timer = window.setTimeout(() => {
      setIsMobileNavMounted(false)
      setIsMobileNavClosing(false)
    }, MOBILE_NAV_ANIMATION_MS)
    return () => window.clearTimeout(timer)
  }, [isMobileNavClosing])

  useEffect(() => {
    if (!isMobileNavMounted) {
      return
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileNavClosing(true)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [isMobileNavMounted])

  useLayoutEffect(() => {
    hydratePortalEnvironmentForUser(authUser?.merchantId ?? null)
  }, [authUser?.merchantId])

  useEffect(() => {
    if (!authUser?.merchantId) {
      return
    }
    if (profileQuery.isPending || profileQuery.isError || !hasProfileData) {
      return
    }
    if (profileKycStatus === 'verified') {
      return
    }
    if (portalEnvironment !== 'live') {
      return
    }
    setIsLiveSwitchConfirmOpen(false)
    setPendingEnvironment(null)
    setPortalEnvironment('test')
    void invalidatePortalQueries(queryClient)
  }, [
    authUser?.merchantId,
    profileQuery.isPending,
    profileQuery.isError,
    hasProfileData,
    profileKycStatus,
    portalEnvironment,
    queryClient,
    setPortalEnvironment,
  ])

  function requestPortalEnvironment(next: PortalEnvironment) {
    if (next === 'live' && !isKycVerified) {
      return
    }
    if (next === 'live' && portalEnvironment === 'test') {
      setPendingEnvironment('live')
      setIsLiveSwitchConfirmOpen(true)
      return
    }
    void applyPortalEnvironment(next)
  }

  async function applyPortalEnvironment(next: PortalEnvironment) {
    setIsLiveSwitchConfirmOpen(false)
    setPendingEnvironment(null)
    setPortalEnvironment(next)
    await invalidatePortalQueries(queryClient)
  }

  const handleLogout = async () => {
    if (isLoggingOut) {
      return
    }

    setIsLoggingOut(true)
    try {
      await logout()
    } catch (error) {
      // 503 means the server could not end the session. Per the contract the
      // local token is cleared either way, but the user is told it may still
      // be live server-side so they can retry from the login screen.
      if (error instanceof LogoutUnavailableError) {
        useAuthNoticeStore.getState().setNotice(error.message)
      }
      // Any other failure: clear locally so the user is not stuck signed in.
    }
    clearAuthSession()
    queryClient.clear()
    // Store is module-level and survives the route change, so a later sign-in
    // in this tab would otherwise land straight back on the notice.
    useAccountBlockStore.getState().clearBlock()
    await navigate({ to: '/login' })
    setIsLoggingOut(false)
  }

  const handleLogoutRef = useRef(handleLogout)
  handleLogoutRef.current = handleLogout

  const {
    isWarningOpen: isInactivityLogoutWarningOpen,
    secondsLeft: inactivitySecondsLeft,
    cancelWarning: cancelInactivityLogout,
  } = useInactivityLogout({
    enabled: Boolean(authUser) && !isLoggingOut,
    onLogout: () => void handleLogoutRef.current(),
  })

  /**
   * Section F. The server is the source of truth: GET /portal/me clears this
   * once an admin approves, so prefer its answer over the stored session.
   */
  const approvalRequired = profileQuery.data
    ? profileQuery.data.approvalRequired === true
    : authUser?.approvalRequired === true

  // Keep the stored session in step so a reload does not flash the dashboard.
  useEffect(() => {
    if (!authUser || profileQuery.data?.approvalRequired === undefined) {
      return
    }
    if (authUser.approvalRequired !== profileQuery.data.approvalRequired) {
      updateAuthSessionUser({
        approvalRequired: profileQuery.data.approvalRequired,
      })
    }
  }, [authUser, profileQuery.data?.approvalRequired])

  // Approval lands out-of-band, so re-check when the tab comes back.
  useEffect(() => {
    if (!approvalRequired) {
      return
    }
    const recheck = () => {
      if (document.visibilityState === 'visible') {
        void profileQuery.refetch()
      }
    }
    document.addEventListener('visibilitychange', recheck)
    window.addEventListener('focus', recheck)
    return () => {
      document.removeEventListener('visibilitychange', recheck)
      window.removeEventListener('focus', recheck)
    }
  }, [approvalRequired, profileQuery])

  if (approvalRequired) {
    return (
      <AccountUnderReviewScreen
        user={authUser}
        onLogout={() => void handleLogout()}
        isLoggingOut={isLoggingOut}
        onRecheck={() => void profileQuery.refetch()}
        isRechecking={profileQuery.isFetching}
      />
    )
  }

  return (
    <section className="h-screen bg-(--color-background)">
      {appToastMessage ? (
        <Toast
          message={appToastMessage}
          variant={appToastVariant}
          durationMs={6000}
          onClose={clearAppToast}
        />
      ) : null}
      {accountBlockKind ? (
        <AccountBlockedNotice
          onLogout={() => void handleLogout()}
          isLoggingOut={isLoggingOut}
        />
      ) : null}
      <div
        className={`grid h-full transition-[grid-template-columns] duration-300 ease-in-out motion-reduce:transition-none ${
          isSidebarCollapsed
            ? 'lg:grid-cols-[var(--sidebar-collapsed-width)_1fr]'
            : 'lg:grid-cols-[var(--sidebar-width)_1fr]'
        }`}
      >
        <aside
          className={`relative z-50 hidden h-full shrink-0 flex-col overflow-visible border-r border-(--sidebar-border) bg-(--sidebar-bg) transition-[width] duration-300 ease-in-out motion-reduce:transition-none lg:flex ${
            isSidebarCollapsed
              ? 'w-(--sidebar-collapsed-width)'
              : 'w-(--sidebar-width)'
          }`}
        >
          <header className="dashboard-shell-header justify-center px-3">
            <DashboardSidebarLogo collapsed={isSidebarCollapsed} />
          </header>
          <button
            type="button"
            className="absolute top-13 -right-3.5 z-60 inline-flex size-7 items-center justify-center rounded-full border border-(--sidebar-border) bg-(--dash-surface) text-(--sidebar-link) shadow-sm transition-[color,background-color,transform] duration-200 hover:scale-105 hover:bg-(--dash-surface-2) hover:text-(--sidebar-link-hover) active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--color-accent)/40 motion-reduce:transition-none"
            onClick={toggleSidebar}
            aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!isSidebarCollapsed}
            title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <svg
              viewBox="0 0 20 20"
              className={`size-4 fill-current transition-transform duration-300 ease-in-out motion-reduce:transition-none ${
                isSidebarCollapsed ? 'rotate-180' : ''
              }`}
              aria-hidden
            >
              <path d="M12.8 4.7a.75.75 0 0 1 0 1.06L8.56 10l4.24 4.24a.75.75 0 1 1-1.06 1.06l-4.77-4.77a.75.75 0 0 1 0-1.06l4.77-4.77a.75.75 0 0 1 1.06 0Z" />
            </svg>
          </button>
          <DashboardSidebarNav
            pathname={pathname}
            portalEnvironment={portalEnvironment}
            onRequestEnvironment={requestPortalEnvironment}
            isKycVerified={isKycVerified}
            onLogout={() => void handleLogout()}
            isLoggingOut={isLoggingOut}
            collapsed={isSidebarCollapsed}
          />
        </aside>

        {isMobileNavMounted ? (
          <div className="fixed inset-0 z-[60] lg:hidden" role="presentation">
            <button
              type="button"
              className={`dashboard-mobile-nav-scrim absolute inset-0 ${
                isMobileNavClosing
                  ? 'dashboard-mobile-nav-scrim--out'
                  : 'dashboard-mobile-nav-scrim--in'
              }`}
              aria-label="Close navigation menu"
              onClick={closeMobileNav}
            />
            <aside
              id="dashboard-mobile-nav"
              className={`absolute inset-y-0 left-0 flex h-full w-(--sidebar-width) max-w-[min(100vw-3rem,var(--sidebar-width))] flex-col border-r border-(--sidebar-border) bg-(--sidebar-bg) shadow-[4px_0_24px_rgba(15,7,0,0.12)] will-change-transform ${
                isMobileNavClosing
                  ? 'dashboard-mobile-nav--out'
                  : 'dashboard-mobile-nav--in'
              }`}
              aria-label="Main navigation"
              aria-hidden={isMobileNavClosing}
            >
              <header className="dashboard-shell-header gap-2 px-3">
                <div className="flex min-w-0 flex-1 items-center justify-center">
                  <DashboardSidebarLogo />
                </div>
                <button
                  type="button"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-(--sidebar-border) bg-(--color-card) text-(--color-foreground) transition hover:bg-(--sidebar-segment-hover) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--color-accent)/40"
                  onClick={closeMobileNav}
                  aria-label="Close navigation menu"
                >
                  <MobileNavCloseIcon />
                </button>
              </header>
              <DashboardSidebarNav
                pathname={pathname}
                portalEnvironment={portalEnvironment}
                onRequestEnvironment={requestPortalEnvironment}
                isKycVerified={isKycVerified}
                onLogout={() => void handleLogout()}
                isLoggingOut={isLoggingOut}
                onNavigate={closeMobileNav}
                reserveTestBannerSpace
              />
            </aside>
          </div>
        ) : null}

        <main className="flex h-full min-h-0 flex-col overflow-hidden bg-(--dashboard-main-bg)">
          <DashboardOutletHeader
            authUser={authUser}
            profile={profileQuery.data}
            isProfilePending={profileQuery.isPending && Boolean(authUser)}
            isMobileNavOpen={isMobileNavOpen}
            onOpenMobileNav={openMobileNav}
          />

          <div
            className={`dashboard-outlet min-h-0 flex-1 overflow-y-auto p-4 md:p-5 ${portalEnvironment === 'test' ? 'pb-32' : ''}`}
          >
          {showMfaPendingBanner ? (
            <section className="mb-4 border border-(--color-accent)/40 bg-(--color-primary) px-4 py-2.5">
              <div className="flex flex-col items-center justify-center gap-y-0.5 [font-family:var(--font-body)] text-[13px] text-(--color-background)/88">
                <span className="inline-flex items-center gap-1 font-semibold text-(--color-background)">
                  Finish two-factor setup
                </span>
                <div className="text-center">
                  Complete MFA enrollment to protect your account.{' '}
                  <Link
                    to="/dashboard/settings"
                    search={{ tab: 'security' }}
                    className="font-semibold text-(--color-background) underline underline-offset-2"
                  >
                    Open Security
                  </Link>
                </div>
              </div>
            </section>
          ) : null}
          {showKycPendingBanner ? (
            <section className="mb-4 border border-(--color-accent)/40 bg-(--color-primary) px-4 py-2.5">
              <div className="flex flex-col items-center justify-center gap-y-0.5 [font-family:var(--font-body)] text-[13px] text-(--color-background)/88">
                <span className="inline-flex items-center gap-1 font-semibold text-(--color-background)">
                  <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 fill-amber-400" aria-hidden="true">
                    <path d="M10 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15Zm0 2.75a.75.75 0 0 1 .75.75v4a.75.75 0 0 1-1.5 0V6a.75.75 0 0 1 .75-.75Zm0 8.25a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z" />
                  </svg>
                  KYC pending verification
                </span>
                <div className="text-center">
                  Your business profile has been submitted and is currently under
                  compliance review.
                </div>
              </div>
            </section>
          ) : showActivationBanner ? (
            <section className="mb-4 border border-(--color-accent)/40 bg-(--color-primary) px-4 py-2.5">
              <div className="flex flex-col items-center justify-center gap-y-0.5 [font-family:var(--font-body)] text-[13px] text-(--color-background)/88">
                <span className="inline-flex items-center gap-1 font-semibold text-(--color-background)">
                  <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 fill-amber-400" aria-hidden="true">
                    <path d="M10 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15Zm0 2.75a.75.75 0 0 1 .75.75v4a.75.75 0 0 1-1.5 0V6a.75.75 0 0 1 .75-.75Zm0 8.25a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z" />
                  </svg>
                  {isKycRejected
                    ? 'Action required: Resubmit KYC verification'
                    : 'Urgent: Submit Additional Information'}
                </span>
                <div className="text-center">
                  <span>
                    {isKycRejected
                      ? 'Your KYC submission was rejected. Please review your details and resubmit.'
                      : 'To keep your account active, you need to provide additional business information.'}
                  </span>{' '}
                  <button
                    type="button"
                    className="cursor-pointer font-semibold text-(--color-background) underline underline-offset-2"
                    onClick={openKycDialog}
                  >
                    Continue
                  </button>
                </div>
              </div>
            </section>
          ) : null}
          {isTimeZoneReady ? (
            <Fragment key={merchantTimeZone ?? 'browser'}>
              <Outlet />
            </Fragment>
          ) : (
            <div className="flex min-h-40 items-center justify-center">
              <LoadingSpinner label="Loading…" />
            </div>
          )}
          </div>
        </main>
      </div>
      {authUser ? (
        <KycActivationModal
          isOpen={isKycModalOpen}
          merchantId={authUser.merchantId}
          onClose={closeKycDialog}
          kycStatus={profileQuery.data?.kycStatus}
          businessProfileStatus={profileQuery.data?.businessProfile?.status}
        />
      ) : null}

      {portalEnvironment === 'test' && !isMobileNavMounted ? <TestModeBanner /> : null}

      <Dialog
        isOpen={isInactivityLogoutWarningOpen}
        onClose={cancelInactivityLogout}
        title="Logging out"
        description={`You have been inactive. Signing out in ${inactivitySecondsLeft} second${inactivitySecondsLeft === 1 ? '' : 's'} for your security.`}
        maxWidthClassName="max-w-md"
        showCloseButton={false}
        closeOnBackdrop={false}
        footer={
          <div className="dialog-action-row flex justify-end">
            <Button
              type="button"
              variant="ghost"
              className="h-10 px-4 text-xs"
              onClick={cancelInactivityLogout}
            >
              Stay signed in
            </Button>
          </div>
        }
      />

      <SwitchToLiveDialog
        isOpen={isLiveSwitchConfirmOpen}
        onClose={() => {
          setIsLiveSwitchConfirmOpen(false)
          setPendingEnvironment(null)
        }}
        onConfirm={() => {
          if (pendingEnvironment === 'live') {
            void applyPortalEnvironment('live')
          }
        }}
      />

      <TransactionDetailDialog
        selectedTransactionId={selectedTransactionId}
        onClose={closeTransactionDetail}
        detailQuery={transactionDetailQuery}
      />
      <PortalStepUpDialog />
      <PayoutPinDialog />
    </section>
  )
}
