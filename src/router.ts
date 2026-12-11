import { createRouter } from '@tanstack/react-router'
import { NotFound } from './components/NotFound.tsx'
import { RoutePending } from './components/RoutePending.tsx'
import { Route as rootRoute } from './routes/__root.tsx'
import { Route as indexRoute } from './routes/index.tsx'
import { Route as authRoute } from './routes/auth.tsx'
import { Route as loginRoute } from './routes/login.tsx'
import { Route as signupRoute } from './routes/signup.tsx'
import { Route as requestAccessRoute } from './routes/request-access.tsx'
import { Route as verifyEmailRoute } from './routes/verify-email.tsx'
import { Route as resendVerificationRoute } from './routes/resend-verification.tsx'
import { Route as forgotPasswordRoute } from './routes/forgot-password.tsx'
import { Route as resetPasswordRoute } from './routes/reset-password.tsx'
import { Route as forgotPayoutPinRoute } from './routes/forgot-payout-pin.tsx'
import { Route as resetPayoutPinRoute } from './routes/reset-payout-pin.tsx'
import { Route as dashboardOnboardingPayoutPinRoute } from './routes/dashboard.onboarding.payout-pin.tsx'
import { Route as dashboardOnboardingWaitingRoute } from './routes/dashboard.onboarding.waiting-for-admin.tsx'
import { Route as dashboardRoute } from './routes/dashboard.tsx'
import { Route as dashboardIndexRoute } from './routes/dashboard.index.tsx'
import { Route as dashboardTransactionsRoute } from './routes/dashboard.transactions.tsx'
import { Route as dashboardCustomersRoute } from './routes/dashboard.customers.tsx'
import { Route as dashboardCustomersCustomerIdRoute } from './routes/dashboard.customers.$customerId.tsx'
import { Route as dashboardPayoutsRoute } from './routes/dashboard.payouts.tsx'
import { Route as dashboardPayoutApprovalsRoute } from './routes/dashboard.payout-approvals.tsx'
import { Route as dashboardPayoutApprovalDetailRoute } from './routes/dashboard.payout-approvals.$approvalId.tsx'
import { Route as dashboardPyusdRoute } from './routes/dashboard.pyusd.tsx'
import { Route as dashboardSettingsRoute } from './routes/dashboard.settings.tsx'
import { Route as dashboardWalletsIndexRoute } from './routes/dashboard.wallets.index.tsx'
import { Route as dashboardWalletsWalletIdRoute } from './routes/dashboard.wallets.$walletId.tsx'

const dashboardRouteTree = dashboardRoute.addChildren([
  dashboardIndexRoute,
  dashboardTransactionsRoute,
  dashboardWalletsIndexRoute,
  dashboardWalletsWalletIdRoute,
  dashboardCustomersRoute,
  dashboardCustomersCustomerIdRoute,
  dashboardPayoutsRoute,
  dashboardPayoutApprovalsRoute,
  dashboardPayoutApprovalDetailRoute,
  dashboardPyusdRoute,
  dashboardSettingsRoute,
  dashboardOnboardingPayoutPinRoute,
  dashboardOnboardingWaitingRoute,
])

const authRouteTree = authRoute.addChildren([
  loginRoute,
  signupRoute,
  requestAccessRoute,
  verifyEmailRoute,
  resendVerificationRoute,
  forgotPasswordRoute,
  resetPasswordRoute,
  forgotPayoutPinRoute,
  resetPayoutPinRoute,
])

const routeTree = rootRoute.addChildren([
  indexRoute,
  authRouteTree,
  dashboardRouteTree,
])

export const router = createRouter({
  routeTree,
  defaultPendingComponent: RoutePending,
  defaultNotFoundComponent: NotFound,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
