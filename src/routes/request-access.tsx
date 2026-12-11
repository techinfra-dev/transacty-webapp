import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { Route as authRoute } from './auth.tsx'

export const Route = createRoute({
  getParentRoute: () => authRoute,
  path: 'request-access',
  component: lazyRouteComponent(
    () => import('../features/auth/pages/RequestAccessPage.tsx'),
    'RequestAccessPage',
  ),
})
