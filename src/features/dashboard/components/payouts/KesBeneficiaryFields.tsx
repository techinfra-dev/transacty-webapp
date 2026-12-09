import { Input } from '../../../../components/ui/Input.tsx'
import type { KePayoutFormPayload } from '../../services/kePayoutSchemas.ts'
import type { NuvionPayoutFormPayload } from '../../services/nuvionPayoutSchemas.ts'
import type { KeStablecoinQuote } from '../../services/keStablecoinPayoutSchemas.ts'
import {
  checkStablecoinAddress,
  stablecoinNetworkLabel,
} from '../../services/keStablecoinPayoutSchemas.ts'
import { normalizeKenyaMsisdn } from '../../utils/kenyaMarket.ts'
import { NuvionBeneficiaryFields } from './NuvionBeneficiaryFields.tsx'
import { KesStablecoinQuoteCard } from './KesStablecoinQuoteCard.tsx'

interface KesBeneficiaryFieldsProps {
  kePayload: KePayoutFormPayload
  setKePayload: React.Dispatch<React.SetStateAction<KePayoutFormPayload>>
  nuvionPayload: NuvionPayoutFormPayload
  setNuvionPayload: React.Dispatch<React.SetStateAction<NuvionPayoutFormPayload>>
  nuvionEntityApproved: boolean
  setStablecoinQuote: React.Dispatch<React.SetStateAction<KeStablecoinQuote | null>>
}

export function KesBeneficiaryFields({
  kePayload,
  setKePayload,
  nuvionPayload,
  setNuvionPayload,
  nuvionEntityApproved,
  setStablecoinQuote,
}: KesBeneficiaryFieldsProps) {
  const addressCheck = checkStablecoinAddress(
    kePayload.stablecoinCurrency,
    kePayload.recipientAddress,
  )

  return (
    <div className="space-y-4">
      {/*
        Kenya settlement is USDT/USDC only for now. The M-Pesa and bank transfer
        options are hidden; their fields below stay in place but cannot be
        reached while the channel is always 'stablecoin' (see
        initialKePayoutPayload).
      */}
      <div className="payout-field-grid">
        <h2 className="payout-panel-section-title sm:col-span-2">
          Kenya payout method
        </h2>
        <p className="payout-panel-section-desc sm:col-span-2">
          Convert your KES wallet out to USDT or USDC.
        </p>
      </div>

      {kePayload.channel === 'bank' ? (
        nuvionEntityApproved ? (
          <NuvionBeneficiaryFields
            nuvionPayload={nuvionPayload}
            setNuvionPayload={setNuvionPayload}
            lockDestinationType
          />
        ) : (
          <p className="payout-alert payout-alert--inline">
            Complete and get your business entity approved in Settings → Markets before sending KES
            bank transfers.
          </p>
        )
      ) : kePayload.channel === 'stablecoin' ? (
        <div className="payout-field-grid payout-field-grid--two">
          <h2 className="payout-panel-section-title sm:col-span-2">
            Stablecoin destination
          </h2>
          <p className="payout-panel-section-desc sm:col-span-2">
            Enter the {kePayload.stablecoinCurrency} wallet that should receive the
            funds. The rate refreshes automatically.
          </p>

          <div className="sm:col-span-2">
            <KesStablecoinQuoteCard
              variant="compact"
              amount={kePayload.amount}
              currency={kePayload.stablecoinCurrency}
              setStablecoinQuote={setStablecoinQuote}
            />
          </div>

          <div className="payout-field sm:col-span-2">
            <span className="payout-field-label">Network</span>
            <p className="kes-network-fixed">
              {kePayload.stablecoinCurrency} on{' '}
              <b>{stablecoinNetworkLabel(kePayload.stablecoinCurrency)}</b>
            </p>
            <p className="payout-field-hint">
              Send only to a {kePayload.stablecoinCurrency} address on{' '}
              {stablecoinNetworkLabel(kePayload.stablecoinCurrency)}. Funds sent to
              another network can be lost.
            </p>
          </div>

          <label className="payout-field sm:col-span-2">
            <span className="payout-field-label">Recipient address</span>
            <Input
              placeholder={
                kePayload.stablecoinCurrency === 'USDC' ? '0x…' : 'T…'
              }
              value={kePayload.recipientAddress}
              onChange={(event) =>
                setKePayload((previous) => ({
                  ...previous,
                  recipientAddress: event.target.value.trim(),
                }))
              }
              className={`font-[ui-monospace,monospace] text-sm ${
                addressCheck.state === 'invalid' ? 'border-red-500!' : ''
              }`}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={64}
              aria-invalid={addressCheck.state === 'invalid'}
              aria-describedby="kes-address-check"
            />
            <span
              id="kes-address-check"
              role={addressCheck.state === 'invalid' ? 'alert' : undefined}
              className={`kes-address-check kes-address-check--${addressCheck.state}`}
            >
              {addressCheck.message}
            </span>
          </label>

          <label className="payout-field sm:col-span-2">
            <span className="payout-field-label">Beneficiary name</span>
            <Input
              placeholder="Jane Doe"
              value={kePayload.accountName}
              onChange={(event) =>
                setKePayload((previous) => ({
                  ...previous,
                  accountName: event.target.value,
                }))
              }
            />
          </label>

          <label className="payout-field sm:col-span-2">
            <span className="payout-field-label">Narration (optional)</span>
            <Input
              placeholder="Supplier payment"
              value={kePayload.description}
              onChange={(event) =>
                setKePayload((previous) => ({
                  ...previous,
                  description: event.target.value,
                }))
              }
            />
          </label>
        </div>
      ) : (
        <div className="payout-field-grid">
          <h2 className="payout-panel-section-title sm:col-span-2">
            M-Pesa recipient
          </h2>
          <p className="payout-panel-section-desc sm:col-span-2">
            Send KES to a Kenyan M-Pesa number. Confirm the phone number before
            continuing.
          </p>

          <label className="payout-field sm:col-span-2">
            <span className="payout-field-label">Recipient name</span>
            <Input
              placeholder="Jane Doe"
              value={kePayload.accountName}
              onChange={(event) =>
                setKePayload((previous) => ({
                  ...previous,
                  accountName: event.target.value,
                }))
              }
            />
          </label>

          <label className="payout-field">
            <span className="payout-field-label">M-Pesa number</span>
            <Input
              placeholder="254712345678"
              inputMode="tel"
              autoComplete="tel"
              value={kePayload.accountNumber}
              onChange={(event) =>
                setKePayload((previous) => ({
                  ...previous,
                  accountNumber: event.target.value.replace(/[^\d+]/g, ''),
                }))
              }
              onBlur={() =>
                setKePayload((previous) => ({
                  ...previous,
                  accountNumber: normalizeKenyaMsisdn(previous.accountNumber),
                }))
              }
            />
          </label>

          <label className="payout-field">
            <span className="payout-field-label">Confirm M-Pesa number</span>
            <Input
              placeholder="254712345678"
              inputMode="tel"
              autoComplete="off"
              value={kePayload.confirmAccountNumber}
              onChange={(event) =>
                setKePayload((previous) => ({
                  ...previous,
                  confirmAccountNumber: event.target.value.replace(/[^\d+]/g, ''),
                }))
              }
              onBlur={() =>
                setKePayload((previous) => ({
                  ...previous,
                  confirmAccountNumber: normalizeKenyaMsisdn(
                    previous.confirmAccountNumber,
                  ),
                }))
              }
            />
          </label>

          <label className="payout-field sm:col-span-2">
            <span className="payout-field-label">Description (optional)</span>
            <Input
              placeholder="Supplier payment"
              value={kePayload.description}
              onChange={(event) =>
                setKePayload((previous) => ({
                  ...previous,
                  description: event.target.value,
                }))
              }
            />
          </label>
        </div>
      )}
    </div>
  )
}
