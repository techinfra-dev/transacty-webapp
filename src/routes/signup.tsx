import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { Route as authRoute } from './auth.tsx'

export const Route = createRoute({
  getParentRoute: () => authRoute,
  path: 'signup',
  validateSearch: (search: Record<string, unknown>): { invite?: string } => {
    const invite = typeof search.invite === 'string' ? search.invite.trim() : ''
    return invite ? { invite } : {}
  },
  component: lazyRouteComponent(
    () => import('../features/auth/pages/SignUpPage.tsx'),
    'SignUpPage',
  ),
})
