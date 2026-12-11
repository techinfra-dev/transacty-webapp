import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { applyColorScheme, readStoredColorScheme } from './theme/applyTheme.ts'
import './index.css'
import { registerPortalSecurityInterceptor } from './api/portalSecurityInterceptor.ts'
import { router } from './router.ts'

applyColorScheme(readStoredColorScheme())

const queryClient = new QueryClient()

registerPortalSecurityInterceptor({
  // Keep MFA enrollment optional in the UI — do not trap navigation on Security.
  onMfaSetupRequired: () => {},
  onPayoutPinSetupRequired: (adminRequired) => {
    const pathname = router.state.location.pathname
    if (
      pathname.includes('/onboarding/') ||
      pathname.includes('reset-payout-pin') ||
      pathname.includes('forgot-payout-pin')
    ) {
      return
    }
    void router.navigate({
      to: adminRequired
        ? '/dashboard/onboarding/waiting-for-admin'
        : '/dashboard/onboarding/payout-pin',
    })
  },
  onSessionExpired: () => {
    queryClient.clear()
    void router.navigate({ to: '/login' })
  },
  // The notice renders over the dashboard shell; no navigation needed.
  onMerchantSuspended: () => {},
  // Same: the "Account under review" screen replaces the shell in place.
  onApprovalRequired: () => {},
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
