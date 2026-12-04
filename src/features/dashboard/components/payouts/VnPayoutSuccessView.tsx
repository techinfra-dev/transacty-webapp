import { Button } from '../../../../components/ui/Button.tsx'
import type { VnPayoutFormPayload, VnPayoutInstance } from '../../services/vnPayoutSchemas.ts'
import type { PortalEnvironment } from '../../../../types/portalEnvironment.ts'
import { VIETNAM_PAYOUT_CURRENCY } from '../../utils/vietnamMarket.ts'
import { formatPayoutMoney } from './payoutFormatters.ts'

interface VnPayoutSuccessViewProps {
  environment: PortalEnvironment
  vnPayload: VnPayoutFormPayload
  createdPayout: VnPayoutInstance
  formattedPreviewAmount: string
  onCreateAnother: () => void
}

export function VnPayoutSuccessView({
  environment,
  vnPayload,
  createdPayout,
  formattedPreviewAmount,
  onCreateAnother,
}: VnPayoutSuccessViewProps) {
  const transactionId =
    createdPayout.transactionId ?? createdPayout.id ?? createdPayout.reference
  const maskedRecipient = createdPayout.recipient?.masked?.trim()
  const statusLabel = createdPayout.status?.trim() || 'pending'
  const platformFee = createdPayout.fees?.platformFee
  const walletDebit = createdPayout.totalWalletDebit ?? createdPayout.debitAmount

  return (
    <section className="payout-success">
      <span className="payout-success-badge">VND payout created</span>
      <h2 className="payout-success-title">Vietnam MoMo payout submitted</h2>
      <p className="payout-success-desc">
        Your payout request is being processed. VND is debited from your Vietnam
        wallet and sent to the recipient's MoMo e-wallet. Processing can take a
        while before it resolves to success or failed.
      </p>

      <div className="payout-success-details">
        <div>
          <p className="payout-summary-label">Status</p>
          <p className="payout-summary-value capitalize">{statusLabel}</p>
        </div>
        <div>
          <p className="payout-summary-label">Amount</p>
          <p className="payout-summary-value">{formattedPreviewAmount}</p>
        </div>
        <div>
          <p className="payout-summary-label">Environment</p>
          <p className="payout-summary-value uppercase">{environment}</p>
        </div>
        <div>
          <p className="payout-summary-label">Recipient</p>
          <p className="payout-summary-value">
            {maskedRecipient ||
              vnPayload.benificiaryAccountInfo.holderName ||
              '—'}
          </p>
          {maskedRecipient ? (
            <p className="payout-summary-value payout-summary-value--muted">
              {vnPayload.benificiaryAccountInfo.holderName || 'MoMo recipient'}
            </p>
          ) : null}
        </div>
        <div>
          <p className="payout-summary-label">MoMo number</p>
          <p className="payout-summary-value font-[ui-monospace,monospace] text-xs break-all">
            {vnPayload.benificiaryAccountInfo.number || '—'}
          </p>
        </div>
        {platformFee ? (
          <div>
            <p className="payout-summary-label">Platform fee</p>
            <p className="payout-summary-value">
              {formatPayoutMoney(VIETNAM_PAYOUT_CURRENCY, platformFee)}
            </p>
          </div>
        ) : null}
        {walletDebit ? (
          <div>
            <p className="payout-summary-label">Wallet debit</p>
            <p className="payout-summary-value">
              {formatPayoutMoney(VIETNAM_PAYOUT_CURRENCY, walletDebit)}
            </p>
          </div>
        ) : null}
        {createdPayout.reference ? (
          <div>
            <p className="payout-summary-label">Reference</p>
            <p className="payout-summary-value font-[ui-monospace,monospace] text-xs">
              {createdPayout.reference}
            </p>
          </div>
        ) : null}
        {transactionId ? (
          <div>
            <p className="payout-summary-label">Transaction ID</p>
            <p className="payout-summary-value font-[ui-monospace,monospace] text-xs">
              {transactionId}
            </p>
          </div>
        ) : null}
        <div>
          <p className="payout-summary-label">Settlement</p>
          <p className="payout-summary-value">
            {formatPayoutMoney(VIETNAM_PAYOUT_CURRENCY, vnPayload.amount)} · MoMo
          </p>
        </div>
      </div>

      <Button
        type="button"
        className="payout-btn-primary mt-6"
        onClick={onCreateAnother}
      >
        Create another payout
      </Button>
    </section>
  )
}
