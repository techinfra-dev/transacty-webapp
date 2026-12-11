import type { ReactNode } from 'react'

interface PayoutAmountFieldProps {
  currency: string
  value: string
  onChange: (nextAmount: string) => void
  minimumAmount: number
  maximumAmount: number | undefined
  availableLabel: string
  caption?: string
  /** Zero-decimal currencies (VND): digits only, no decimal point. */
  integerOnly?: boolean
  /** Pinned to the card's top-right, e.g. the USDT/USDC picker. */
  headerAction?: ReactNode
}

/** Keeps typing to a single well-formed decimal without fighting the caret. */
function sanitizeAmountInput(next: string, integerOnly: boolean) {
  if (integerOnly) {
    return next.replace(/\D/g, '')
  }
  const cleaned = next.replace(/[^\d.]/g, '')
  const [whole, ...fractions] = cleaned.split('.')
  if (fractions.length === 0) {
    return whole
  }
  return `${whole}.${fractions.join('').slice(0, 2)}`
}

function formatLimit(amount: number, integerOnly: boolean) {
  const decimals = integerOnly ? 0 : 2
  return amount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

export function PayoutAmountField({
  currency,
  value,
  onChange,
  minimumAmount,
  maximumAmount,
  availableLabel,
  caption,
  integerOnly = false,
  headerAction,
}: PayoutAmountFieldProps) {
  const canUseMax = maximumAmount !== undefined && maximumAmount > 0
  const placeholder = integerOnly ? '0' : '0.00'

  return (
    <div className="payout-amount">
      {headerAction ? (
        <div className="payout-amount-action">{headerAction}</div>
      ) : null}

      <span className="payout-amount-eyebrow">You send</span>

      <div className="payout-amount-entry">
        {/* Mirrors the text so the input grows with the number instead of
            sitting in a fixed-width box. */}
        <span className="payout-amount-sizer" data-value={value || placeholder}>
          <input
            className="payout-amount-input"
            value={value}
            onChange={(event) =>
              onChange(sanitizeAmountInput(event.target.value, integerOnly))
            }
            placeholder={placeholder}
            inputMode={integerOnly ? 'numeric' : 'decimal'}
            autoComplete="off"
            aria-label={`Payout amount in ${currency || 'wallet currency'}`}
          />
        </span>
        <span className="payout-amount-currency">{currency || '—'}</span>
      </div>

      {canUseMax ? (
        <button
          type="button"
          className="payout-amount-max"
          onClick={() => onChange(String(maximumAmount))}
        >
          Max
        </button>
      ) : null}

      <p className="payout-amount-limits">
        Min {formatLimit(minimumAmount, integerOnly)}
        {canUseMax ? ` · Max ${formatLimit(maximumAmount, integerOnly)}` : ''}
      </p>

      <p className="payout-amount-available">
        Available <strong>{availableLabel}</strong>
      </p>

      {caption ? <p className="payout-amount-caption">{caption}</p> : null}
    </div>
  )
}
