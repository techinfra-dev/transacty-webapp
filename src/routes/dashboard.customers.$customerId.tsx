import {
  createRoute,
  lazyRouteComponent,
  redirect,
} from '@tanstack/react-router'
import {
  isCustomerDetailTabId,
  normalizeCustomerDetailTab,
  type CustomerDetailTabId,
} from '../features/dashboard/components/customers/customerDetailTabs.ts'
import { CUSTOMERS_PAGE_ENABLED } from '../features/dashboard/utils/customerVisibility.ts'
import { Route as dashboardRoute } from './dashboard.tsx'

export const Route = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/customers/$customerId',
  beforeLoad: () => {
    if (!CUSTOMERS_PAGE_ENABLED) {
      throw redirect({ to: '/dashboard' })
    }
  },
  validateSearch: (
    search: Record<string, unknown>,
  ): { tab?: CustomerDetailTabId } => {
    const tab = typeof search.tab === 'string' ? search.tab : undefined
    const normalized = normalizeCustomerDetailTab(tab)
    if (normalized) {
      return { tab: normalized }
    }
    if (tab && isCustomerDetailTabId(tab)) {
      return { tab }
    }
    return {}
  },
  component: lazyRouteComponent(
    () => import('../features/dashboard/pages/DashboardCustomerPage.tsx'),
    'DashboardCustomerPage',
  ),
})
