import { useEffect, useId, useRef } from 'react'
import { getTurnstileSiteKey } from '../../utils/turnstile.ts'

/**
 * Cloudflare Turnstile widget (section E).
 *
 * The site key is public and comes from `VITE_TURNSTILE_SITE_KEY`. The secret
 * is backend-only and must never reach the frontend.
 *
 * When no site key is configured the widget renders nothing and reports a null
 * token, so the forms stay usable before ops switch the CAPTCHA on — the API
 * only enforces it once it has its secret key.
 */

const SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

type TurnstileApi = {
  render: (
    el: HTMLElement,
    options: {
      sitekey: string
      callback: (token: string) => void
      'error-callback'?: () => void
      'expired-callback'?: () => void
      theme?: 'light' | 'dark' | 'auto'
    },
  ) => string
  reset: (widgetId?: string) => void
  remove: (widgetId?: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

let scriptPromise: Promise<void> | null = null

function loadTurnstileScript(): Promise<void> {
  if (window.turnstile) {
    return Promise.resolve()
  }
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src^="https://challenges.cloudflare.com/turnstile"]`,
    )
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('turnstile')))
      return
    }
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.defer = true
    script.addEventListener('load', () => resolve())
    script.addEventListener('error', () => {
      scriptPromise = null
      reject(new Error('Unable to load the security check.'))
    })
    document.head.appendChild(script)
  })
  return scriptPromise
}

export interface TurnstileHandle {
  reset: () => void
}

interface TurnstileWidgetProps {
  /** Receives the token, or null when it expires or errors. */
  onToken: (token: string | null) => void
  /** Bumping this resets the widget — a token is single-use and ~5 min lived. */
  resetSignal?: number
}

export function TurnstileWidget({ onToken, resetSignal = 0 }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const widgetIdRef = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  const elementId = useId()

  useEffect(() => {
    onTokenRef.current = onToken
  }, [onToken])

  const siteKey = getTurnstileSiteKey()

  useEffect(() => {
    if (!siteKey || !containerRef.current) {
      return
    }
    let cancelled = false
    const container = containerRef.current

    void loadTurnstileScript()
      .then(() => {
        if (cancelled || !window.turnstile) {
          return
        }
        widgetIdRef.current = window.turnstile.render(container, {
          sitekey: siteKey,
          callback: (token) => onTokenRef.current(token),
          'error-callback': () => onTokenRef.current(null),
          'expired-callback': () => onTokenRef.current(null),
        })
      })
      .catch(() => {
        if (!cancelled) {
          onTokenRef.current(null)
        }
      })

    return () => {
      cancelled = true
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current)
        widgetIdRef.current = null
      }
    }
  }, [siteKey])

  // A token works once, so every submit attempt needs a fresh one.
  useEffect(() => {
    if (resetSignal === 0 || !widgetIdRef.current || !window.turnstile) {
      return
    }
    window.turnstile.reset(widgetIdRef.current)
    onTokenRef.current(null)
  }, [resetSignal])

  if (!siteKey) {
    return null
  }

  return <div ref={containerRef} id={elementId} className="mt-1" />
}
