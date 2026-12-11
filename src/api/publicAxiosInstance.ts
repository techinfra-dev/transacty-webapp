import axios from 'axios'
import { getPublicApiBaseUrl } from '../config/env.ts'

/**
 * Client for the unauthenticated `/public/*` endpoints (section J).
 *
 * Separate from `axiosInstance` on purpose: these calls carry no session, and
 * must not pick up the portal interceptor's auth handling (a 401/403 here is
 * ordinary form feedback, not a dead session).
 */
export const publicAxiosInstance = axios.create({
  baseURL: getPublicApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
})
