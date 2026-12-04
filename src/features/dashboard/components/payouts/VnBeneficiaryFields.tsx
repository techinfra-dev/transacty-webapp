import { Input } from '../../../../components/ui/Input.tsx'
import type { VnPayoutFormPayload } from '../../services/vnPayoutSchemas.ts'
import { normalizeVietnamMsisdn } from '../../utils/vietnamMarket.ts'

interface VnBeneficiaryFieldsProps {
  vnPayload: VnPayoutFormPayload
  setVnPayload: React.Dispatch<React.SetStateAction<VnPayoutFormPayload>>
}

export function VnBeneficiaryFields({
  vnPayload,
  setVnPayload,
}: VnBeneficiaryFieldsProps) {
  const account = vnPayload.benificiaryAccountInfo

  function setAccount(patch: Partial<typeof account>) {
    setVnPayload((previous) => ({
      ...previous,
      benificiaryAccountInfo: { ...previous.benificiaryAccountInfo, ...patch },
    }))
  }

  const numbersMismatch =
    vnPayload.confirmAccountNumber.trim().length > 0 &&
    vnPayload.confirmAccountNumber.trim() !== account.number.trim()

  return (
    <div className="payout-field-grid">
      <h2 className="payout-panel-section-title sm:col-span-2">
        MoMo recipient
      </h2>
      <p className="payout-panel-section-desc sm:col-span-2">
        Send VND to a Vietnamese MoMo e-wallet. Bank accounts are not available
        yet. Confirm the phone number before continuing.
      </p>

      <label className="payout-field sm:col-span-2">
        <span className="payout-field-label">Account holder name</span>
        <Input
          placeholder="NGUYEN VAN A"
          value={account.holderName}
          onChange={(event) => setAccount({ holderName: event.target.value })}
        />
      </label>

      <label className="payout-field">
        <span className="payout-field-label">MoMo number</span>
        <Input
          placeholder="0901234567"
          inputMode="tel"
          autoComplete="tel"
          value={account.number}
          onChange={(event) =>
            setAccount({ number: event.target.value.replace(/[^\d+]/g, '') })
          }
          onBlur={() =>
            setAccount({ number: normalizeVietnamMsisdn(account.number) })
          }
        />
      </label>

      <label className="payout-field">
        <span className="payout-field-label">Confirm MoMo number</span>
        <Input
          placeholder="0901234567"
          inputMode="tel"
          autoComplete="off"
          value={vnPayload.confirmAccountNumber}
          onChange={(event) =>
            setVnPayload((previous) => ({
              ...previous,
              confirmAccountNumber: event.target.value.replace(/[^\d+]/g, ''),
            }))
          }
          onBlur={() =>
            setVnPayload((previous) => ({
              ...previous,
              confirmAccountNumber: normalizeVietnamMsisdn(
                previous.confirmAccountNumber,
              ),
            }))
          }
        />
        {numbersMismatch ? (
          <span className="payout-field-hint text-rose-600">
            Account number and confirmation do not match.
          </span>
        ) : null}
      </label>

      <label className="payout-field sm:col-span-2">
        <span className="payout-field-label">Beneficiary national ID</span>
        <Input
          placeholder="001099012345"
          value={account.personalId}
          onChange={(event) => setAccount({ personalId: event.target.value })}
        />
        <span className="payout-field-hint">
          Required for all Vietnam payouts.
        </span>
      </label>
    </div>
  )
}
