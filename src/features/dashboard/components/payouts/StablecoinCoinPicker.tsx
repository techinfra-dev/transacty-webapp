import type { CSSProperties } from 'react'
import type { KeStablecoinCurrency } from '../../services/keStablecoinPayoutSchemas.ts'

const COINS: KeStablecoinCurrency[] = ['USDT', 'USDC']

interface StablecoinCoinPickerProps {
  currency: KeStablecoinCurrency
  onChange: (currency: KeStablecoinCurrency) => void
}

/**
 * USDT / USDC toggle. Lives in the amount card header on the amount step, so
 * the choice sits next to the figure it changes.
 */
export function StablecoinCoinPicker({
  currency,
  onChange,
}: StablecoinCoinPickerProps) {
  return (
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
          onClick={() => onChange(coin)}
        >
          {coin}
        </button>
      ))}
    </div>
  )
}
