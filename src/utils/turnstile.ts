/**
 * Cloudflare Turnstile configuration (section E).
 *
 * The site key is public and safe in the bundle; the secret key is
 * backend-only. When no site key is set the widget renders nothing and the
 * forms stay usable — the API only enforces the CAPTCHA once it has its own
 * secret, so the widget can ship first.
 */
export function getTurnstileSiteKey(): string | null {
  const key = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined
  return key?.trim() ? key.trim() : null
}

/** True when the CAPTCHA is configured and a token is therefore required. */
export function isTurnstileEnabled() {
  return getTurnstileSiteKey() !== null
}
