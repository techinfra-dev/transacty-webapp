function normalizeBaseUrl(url: string) {
  return url.replace(/\/+$/, '')
}

/**
 * Portal API base: `{VITE_BASE_URL}/portal/` (e.g. auth/login, me/payouts).
 */
export function getPortalApiBaseUrl() {
  const viteBaseUrl = import.meta.env.VITE_BASE_URL as string | undefined

  if (!viteBaseUrl) {
    throw new Error('Missing VITE_BASE_URL environment variable')
  }

  return `${normalizeBaseUrl(viteBaseUrl)}/portal/`
}

/**
 * Public API base: `{VITE_BASE_URL}/public/` — unauthenticated endpoints for
 * access requests and invite lookups (section J). Deliberately separate from
 * the portal base, which is session-authenticated.
 */
export function getPublicApiBaseUrl() {
  const viteBaseUrl = import.meta.env.VITE_BASE_URL as string | undefined

  if (!viteBaseUrl) {
    throw new Error('Missing VITE_BASE_URL environment variable')
  }

  return `${normalizeBaseUrl(viteBaseUrl)}/public/`
}

export function getSupabaseProjectUrl() {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined

  if (!supabaseUrl) {
    throw new Error('Missing VITE_SUPABASE_URL environment variable')
  }

  return normalizeBaseUrl(supabaseUrl)
}

export function getSupabaseAnonKey() {
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as
    | string
    | undefined

  if (!supabaseAnonKey) {
    throw new Error('Missing VITE_SUPABASE_ANON_KEY environment variable')
  }

  return supabaseAnonKey
}
