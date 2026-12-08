import {
  createRoute,
  lazyRouteComponent,
  redirect,
} from '@tanstack/react-router'
import { CUSTOMERS_PAGE_ENABLED } from '../features/dashboard/utils/customerVisibility.ts'
import { Route as dashboardRoute } from './dashboard.tsx'

export const Route = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/customers',
  beforeLoad: () => {
    if (!CUSTOMERS_PAGE_ENABLED) {
      throw redirect({ to: '/dashboard' })
    }
  },
  component: lazyRouteComponent(
    () => import('../features/dashboard/pages/DashboardCustomersPage.tsx'),
    'DashboardCustomersPage',
  ),
})
