import { useEffect, useState, type CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useDebouncedValue } from '../../../../hooks/useDebouncedValue.ts'
import { createKeStablecoinQuote } from '../../services/keStablecoinPayoutService.ts'
import {
  KE_STABLECOIN_APPROX_MIN_SEND,
  KE_STABLECOIN_APPROX_NETWORK_FEE,
  KE_STABLECOIN_QUOTE_QUERY_KEY,
  KE_STABLECOIN_MIN_RECEIVED,
  formatStablecoinAmount,
  getApproxReceivedAmount,
  stablecoinNetworkLabel,
  type KeStablecoinCurrency,
  type KeStablecoinQuote,
} from '../../services/keStablecoinPayoutSchemas.ts'
import { KENYA_PAYOUT_CURRENCY } from '../../utils/kenyaMarket.ts'
import { formatPayoutMoney } from './payoutFormatters.ts'

const QUOTE_DEBOUNCE_MS = 500
const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/
/** Re-quote this long before the server expiry so a submit never races it. */
const EXPIRY_MARGIN_MS = 5_000
const COINS: KeStablecoinCurrency[] = ['USDT', 'USDC']

type KesStablecoinQuoteCardProps = {
  amount: string
  currency: KeStablecoinCurrency
  onCurrencyChange?: (currency: KeStablecoinCurrency) => void
  /**
   * Why no quote is requested for the typed amount (e.g. above the wallet
   * limit). Shown in the card instead of a rate; null when the amount is fine.
   */
  blockedReason?: string | null
  /**
   * Shown with the rate without hiding it, e.g. the amount is more than the
   * wallet holds (the merchant can still see the rate but not continue).
   */
  notice?: string | null
  setStablecoinQuote: (quote: KeStablecoinQuote | null) => void
  /**
   * `full` / `compact` render the rate card. `bare` keeps the quote engine and
   * the coin picker but drops the card itself — the amount step shows the
   * converted figure in the summary sidebar instead.
   */
  variant?: 'full' | 'compact' | 'bare'
}

function msUntilRefresh(quote: KeStablecoinQuote | undefined) {
  if (!quote?.expiresAt) return Infinity
  const expiresAt = new Date(quote.expiresAt).getTime()
  if (Number.isNaN(expiresAt)) return Infinity
  return Math.max(0, expiresAt - Date.now() - EXPIRY_MARGIN_MS)
}

function formatCountdown(ms: number) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

function formatRate(rate: string | null | undefined) {
  const n = Number(rate)
  if (!rate || !Number.isFinite(n) || n <= 0) return null
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 })
}

function RefreshIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <path d="M21 3v6h-6" />
    </svg>
  )
}

/**
 * Live KES → stablecoin quote. Requests a quote automatically once the amount
 * stops changing, refreshes it just before it expires, and hands the current
 * quote to the payout flow (which needs its `quoteId` to submit).
 */
export function KesStablecoinQuoteCard({
  amount,
  currency,
  onCurrencyChange,
  blockedReason = null,
  notice = null,
  setStablecoinQuote,
  variant = 'full',
}: KesStablecoinQuoteCardProps) {
  const trimmedAmount = amount.trim()
  const canQuote = !blockedReason
  const debouncedAmount = useDebouncedValue(trimmedAmount, QUOTE_DEBOUNCE_MS)
  const isSettled = debouncedAmount === trimmedAmount
  const isAmountValid =
    AMOUNT_PATTERN.test(debouncedAmount) && Number(debouncedAmount) > 0
  const enabled = canQuote && isAmountValid && isSettled

  const quoteQuery = useQuery({
    queryKey: [...KE_STABLECOIN_QUOTE_QUERY_KEY, debouncedAmount, currency],
    queryFn: () => createKeStablecoinQuote({ amount: debouncedAmount, currency }),
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: (query) => msUntilRefresh(query.state.data),
    refetchInterval: (query) => {
      const ms = msUntilRefresh(query.state.data)
      return Number.isFinite(ms) ? Math.max(ms, 1_000) : false
    },
  })

  const quote = enabled ? quoteQuery.data : undefined

  // The payout flow submits with this quote's id.
  useEffect(() => {
    setStablecoinQuote(quote ?? null)
  }, [quote, setStablecoinQuote])

  // Ticking clock for the "rate refreshes in" countdown.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!quote?.expiresAt) return
    const id = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(id)
  }, [quote?.expiresAt])

  const expiresAtMs = quote?.expiresAt ? new Date(quote.expiresAt).getTime() : NaN
  const remainingMs = Number.isNaN(expiresAtMs) ? null : expiresAtMs - now
  // Share of the quote's life left, for the draining countdown bar.
  const issuedAtMs = quoteQuery.dataUpdatedAt || now
  const lifetimeMs = Number.isNaN(expiresAtMs) ? 0 : expiresAtMs - EXPIRY_MARGIN_MS - issuedAtMs
  const lifeLeft =
    remainingMs !== null && lifetimeMs > 0
      ? Math.min(1, Math.max(0, (remainingMs - EXPIRY_MARGIN_MS) / lifetimeMs))
      : 1
  const isRefreshing = quoteQuery.isFetching
  const isWaiting = canQuote && Boolean(trimmedAmount) && (!isSettled || (enabled && quoteQuery.isPending))
  const rate = formatRate(quote?.rate)
  const sendAmount = quote?.sourceAmount ?? debouncedAmount

  // Minimum explanation (FRONTEND_KE_PORTAL §4b): at least 11 of the coin must
  // arrive after fees, which takes roughly 13.5 USDT / 17.5 USDC worth of KES.
  const approxMinSend = KE_STABLECOIN_APPROX_MIN_SEND[currency]
  const approxFee = KE_STABLECOIN_APPROX_NETWORK_FEE[currency]
  // destinationAmount is before the on-chain send fee; estimate what arrives.
  const approxNet = getApproxReceivedAmount(quote?.destinationAmount, currency)
  const isBelowMinimum = approxNet !== null && approxNet < KE_STABLECOIN_MIN_RECEIVED
  const rateNumber = Number(quote?.rate)
  const approxMinKes =
    Number.isFinite(rateNumber) && rateNumber > 0
      ? Math.ceil((approxMinSend * rateNumber) / 10) * 10
      : null
  const minimumNote = (
    <p className="kes-quote-min">
      Sent on {stablecoinNetworkLabel(currency)}. The network fee is about {approxFee}{' '}
      {currency}, and the recipient must get at least{' '}
      <b>
        {KE_STABLECOIN_MIN_RECEIVED} {currency}
      </b>{' '}
      after it, so send about {approxMinSend} {currency} worth of KES or more
      {approxMinKes !== null
        ? ` (≈ ${formatPayoutMoney(KENYA_PAYOUT_CURRENCY, String(approxMinKes))} at this rate)`
        : ''}
      .
    </p>
  )

  const liveBadge = (
    <span className={`kes-quote-live ${quote ? 'kes-quote-live--on' : ''}`}>
      <i aria-hidden />
      {quote ? (isRefreshing ? 'Updating' : 'Live rate') : 'Rate'}
    </span>
  )

  const coinPicker =
    variant === 'full' && onCurrencyChange ? (
      <div className="kes-quote-head">
        {liveBadge}
        <div
          className="kes-quote-coins"
          role="radiogroup"
          aria-label="Stablecoin"
          style={{ '--kes-coin-index': COINS.indexOf(currency) } as CSSProperties}
        >
          <span className="kes-quote-coins-thumb" aria-hidden />
          {COINS.map((coin) => (
            <button
              key={coin}
              type="button"
              role="radio"
              aria-checked={currency === coin}
              className={`kes-quote-coin ${currency === coin ? 'kes-quote-coin--active' : ''}`}
              onClick={() => onCurrencyChange(coin)}
            >
              {coin}
            </button>
          ))}
        </div>
      </div>
    ) : (
      <div className="kes-quote-head">
        {liveBadge}
        <span className="kes-quote-pair">
          KES <span aria-hidden>→</span> {currency}
        </span>
      </div>
    )

  let body
  if (trimmedAmount && blockedReason) {
    body = (
      <p className="kes-quote-blocked" role="status">
        {blockedReason}
      </p>
    )
  } else if (!canQuote || !trimmedAmount) {
    body = (
      <p className="kes-quote-empty">
        Enter an amount to see how much {currency} the recipient gets.
      </p>
    )
  } else if (quoteQuery.isError && enabled && !quote) {
    body = (
      <div className="kes-quote-error" role="alert">
        <p>{quoteQuery.error.message || 'Unable to get a rate right now.'}</p>
        <button
          type="button"
          className="kes-quote-refresh"
          onClick={() => void quoteQuery.refetch()}
        >
          <RefreshIcon />
          Try again
        </button>
      </div>
    )
  } else if (isWaiting || !quote) {
    body = (
      <div className="kes-quote-rows" aria-busy="true" aria-live="polite">
        <span className="sr-only">Getting the latest rate…</span>
        <div className="kes-quote-row">
          <span className="kes-quote-row-label">You send</span>
          <span className="kes-quote-skeleton kes-quote-skeleton--sm" />
        </div>
        <div className="kes-quote-row">
          <span className="kes-quote-row-label">They receive</span>
          <span className="kes-quote-skeleton" />
        </div>
      </div>
    )
  } else {
    body = (
      <div className="kes-quote-rows" aria-live="polite">
        <div className="kes-quote-row">
          <span className="kes-quote-row-label">You send</span>
          <span className="kes-quote-send">
            {formatPayoutMoney(KENYA_PAYOUT_CURRENCY, sendAmount)}
          </span>
        </div>
        <div className="kes-quote-route" aria-hidden>
          <span className="kes-quote-route-line" />
          <span className="kes-quote-route-chip">
            {stablecoinNetworkLabel(currency)}
          </span>
          <span className="kes-quote-route-line" />
        </div>
        <div className="kes-quote-row">
          <span className="kes-quote-row-label">They receive</span>
          <span className="kes-quote-receive" key={quote.quoteId}>
            {approxNet !== null ? '≈ ' : ''}
            {approxNet !== null
              ? formatStablecoinAmount(String(Math.max(0, approxNet)))
              : formatStablecoinAmount(quote.destinationAmount)}
            <span className="kes-quote-receive-coin">{currency}</span>
          </span>
        </div>
        <p className="kes-quote-gross">
          {formatStablecoinAmount(quote.destinationAmount)} {currency} before the ≈ {approxFee}{' '}
          {currency} network fee
        </p>
        {notice ? (
          <p className="kes-quote-warning" role="status">
            {notice}
          </p>
        ) : null}
        {isBelowMinimum ? (
          <p className="kes-quote-warning" role="alert">
            After the network fee this is under the {KE_STABLECOIN_MIN_RECEIVED} {currency}{' '}
            minimum and will be refused. Increase the amount.
          </p>
        ) : null}
      </div>
    )
  }

  const visualState = trimmedAmount && blockedReason
    ? 'warning'
    : !canQuote || !trimmedAmount
    ? 'idle'
    : quoteQuery.isError && enabled && !quote
      ? 'error'
      : isWaiting || !quote
        ? 'loading'
        : isBelowMinimum || notice
          ? 'warning'
          : 'live'

  if (variant === 'bare') {
    const warning =
      (trimmedAmount && blockedReason) ||
      notice ||
      (isBelowMinimum
        ? `After the network fee this is under the ${KE_STABLECOIN_MIN_RECEIVED} ${currency} minimum and will be refused. Increase the amount.`
        : null)

    return (
      <div className="kes-quote-bare">
        {onCurrencyChange ? (
          <div
            className="kes-quote-coins"
            role="radiogroup"
            aria-label="Stablecoin"
            style={{ '--kes-coin-index': COINS.indexOf(currency) } as CSSProperties}
          >
            <span className="kes-quote-coins-thumb" aria-hidden />
            {COINS.map((coin) => (
              <button
                key={coin}
                type="button"
                role="radio"
                aria-checked={currency === coin}
                className={`kes-quote-coin ${currency === coin ? 'kes-quote-coin--active' : ''}`}
                onClick={() => onCurrencyChange(coin)}
              >
                {coin}
              </button>
            ))}
          </div>
        ) : null}

        <p className="payout-field-hint">
          Sent on {stablecoinNetworkLabel(currency)} · network fee ≈ {approxFee}{' '}
          {currency} · recipient must get at least {KE_STABLECOIN_MIN_RECEIVED}{' '}
          {currency}
          {approxMinKes !== null
            ? `, so send ${formatPayoutMoney(KENYA_PAYOUT_CURRENCY, String(approxMinKes))} or more`
            : ''}
          .
        </p>

        {quoteQuery.isError && enabled && !quote ? (
          <p className="payout-alert payout-alert--inline" role="alert">
            {quoteQuery.error.message || 'Unable to get a rate right now.'}
          </p>
        ) : null}

        {warning ? (
          <p className="payout-alert payout-alert--inline" role="status">
            {warning}
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <section
      className={`kes-quote ${variant === 'compact' ? 'kes-quote--compact' : ''}`}
      data-state={visualState}
      aria-label={`KES to ${currency} quote`}
    >
      <span className="kes-quote-scan" aria-hidden />
      {coinPicker}
      {body}
      {variant === 'full' ? minimumNote : null}
      {quote ? (
        <footer className="kes-quote-foot">
          <span className="kes-quote-timer" aria-hidden>
            <span style={{ transform: `scaleX(${isRefreshing ? 0 : lifeLeft})` }} />
          </span>
          <span>
            {rate ? (
              <>
                1 {currency} = <b>{rate} KES</b>
              </>
            ) : (
              'Live rate'
            )}
          </span>
          <span className="kes-quote-foot-right">
            {isRefreshing ? (
              'Updating rate…'
            ) : remainingMs !== null ? (
              <>Rate updates in {formatCountdown(remainingMs - EXPIRY_MARGIN_MS)}</>
            ) : null}
            <button
              type="button"
              className="kes-quote-refresh"
              onClick={() => void quoteQuery.refetch()}
              disabled={isRefreshing}
              aria-label="Refresh rate"
            >
              <RefreshIcon />
            </button>
          </span>
        </footer>
      ) : null}
    </section>
  )
}
