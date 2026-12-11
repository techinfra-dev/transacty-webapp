import { Input } from '../../../../components/ui/Input.tsx'
import { DropdownSelect } from '../../../../components/ui/DropdownSelect.tsx'
import type { BeneficiaryAccountInfo, CardHolderInfo } from '../../services/payoutsSchemas.ts'
import type { EurPayoutFormPayload } from '../../services/eurPayoutFormTypes.ts'
import type { CpgPayoutFormPayload } from '../../services/cpgPayoutFormTypes.ts'
import type { BrPayoutFormPayload } from '../../services/brPayoutFormTypes.ts'
import type { NgnPayoutFormPayload } from '../../services/ngnPayoutSchemas.ts'
import type { CadPayoutFormPayload } from '../../services/cadPayoutSchemas.ts'
import type { KePayoutFormPayload } from '../../services/kePayoutSchemas.ts'
import type { NuvionPayoutFormPayload } from '../../services/nuvionPayoutSchemas.ts'
import type { KeStablecoinQuote } from '../../services/keStablecoinPayoutSchemas.ts'
import { KesBeneficiaryFields } from './KesBeneficiaryFields.tsx'
import { KesStablecoinQuoteCard } from './KesStablecoinQuoteCard.tsx'
import { StablecoinCoinPicker } from './StablecoinCoinPicker.tsx'
import { stablecoinNetworkLabel } from '../../services/keStablecoinPayoutSchemas.ts'
import { VnBeneficiaryFields } from './VnBeneficiaryFields.tsx'
import { NuvionBeneficiaryFields } from './NuvionBeneficiaryFields.tsx'
import { useKePayoutFeeQuoteQuery } from '../../hooks/useKePayoutMutations.ts'
import { formatPayoutMoney } from './payoutFormatters.ts'
import type { EurPayoutUserDetails } from '../../services/eurPayoutSchemas.ts'
import type { PayoutFormPayload } from '../../services/payoutFormTypes.ts'
import {
  NGN_INSUFFICIENT_BALANCE_COPY,
  NGN_PAYOUT_FAILED_COPY,
  type NgnPayoutSubmitError,
} from '../../utils/ngnPayoutErrors.ts'
import {
  EUR_PAYOUT_SETTLEMENT_CURRENCY,
  INDIA_PAYOUT_SETTLEMENT_CURRENCY,
  CANADA_PAYOUT_CURRENCY,
  KENYA_PAYOUT_CURRENCY,
  NIGERIA_PAYOUT_CURRENCY,
  cpgNetworkDropdownOptions,
  payoutMethodOptions,
  type PayoutRail,
} from './payoutConstants.ts'
import { CadBeneficiaryFields } from './CadBeneficiaryFields.tsx'
import { NgnBeneficiaryFields } from './NgnBeneficiaryFields.tsx'
import { PayoutAmountField } from './PayoutAmountField.tsx'
import type { VnPayoutFormPayload } from '../../services/vnPayoutSchemas.ts'
import {
  VIETNAM_PAYOUT_CURRENCY,
  formatVndAmount,
} from '../../utils/vietnamMarket.ts'
import { eurPayoutCountryOptionsWithPlaceholder } from '../../utils/eurPayoutCountryOptions.ts'

interface PayoutFormStepsProps {
  step: number
  payoutRail: PayoutRail | null
  payload: PayoutFormPayload
  setPayload: React.Dispatch<React.SetStateAction<PayoutFormPayload>>
  eurPayload: EurPayoutFormPayload
  setEurPayload: React.Dispatch<React.SetStateAction<EurPayoutFormPayload>>
  cpgPayload: CpgPayoutFormPayload
  setCpgPayload: React.Dispatch<React.SetStateAction<CpgPayoutFormPayload>>
  brPayload: BrPayoutFormPayload
  setBrPayload: React.Dispatch<React.SetStateAction<BrPayoutFormPayload>>
  ngnPayload: NgnPayoutFormPayload
  setNgnPayload: React.Dispatch<React.SetStateAction<NgnPayoutFormPayload>>
  cadPayload: CadPayoutFormPayload
  setCadPayload: React.Dispatch<React.SetStateAction<CadPayoutFormPayload>>
  kePayload: KePayoutFormPayload
  setKePayload: React.Dispatch<React.SetStateAction<KePayoutFormPayload>>
  vnPayload: VnPayoutFormPayload
  setVnPayload: React.Dispatch<React.SetStateAction<VnPayoutFormPayload>>
  nuvionPayload: NuvionPayoutFormPayload
  setNuvionPayload: React.Dispatch<React.SetStateAction<NuvionPayoutFormPayload>>
  nuvionEntityApproved: boolean
  stablecoinQuote: KeStablecoinQuote | null
  setStablecoinQuote: React.Dispatch<React.SetStateAction<KeStablecoinQuote | null>>
  displayCurrency: string
  settlementCurrency: string
  effectiveMinimumAmount: number
  effectiveMaximumAmount: number | undefined
  formattedWalletBalance: string
  updateBeneficiaryField: (field: keyof BeneficiaryAccountInfo, value: string) => void
  updateCardHolderField: (field: keyof CardHolderInfo, value: string) => void
  updateBrBeneficiaryField: (field: keyof BeneficiaryAccountInfo, value: string) => void
  updateBrCardHolderField: (field: keyof CardHolderInfo, value: string) => void
  updateEurUserField: (field: keyof EurPayoutUserDetails, value: string) => void
  clientError: string | null
  mutationErrorMessage: string | undefined
  ngnSubmitError?: NgnPayoutSubmitError | null
}

export function PayoutFormSteps({
  step,
  payoutRail,
  payload,
  setPayload,
  eurPayload,
  setEurPayload,
  cpgPayload,
  setCpgPayload,
  brPayload,
  setBrPayload,
  ngnPayload,
  setNgnPayload,
  cadPayload,
  setCadPayload,
  kePayload,
  setKePayload,
  vnPayload,
  setVnPayload,
  nuvionPayload,
  setNuvionPayload,
  nuvionEntityApproved,
  setStablecoinQuote,
  displayCurrency,
  settlementCurrency,
  effectiveMinimumAmount,
  effectiveMaximumAmount,
  formattedWalletBalance,
  updateBeneficiaryField,
  updateCardHolderField,
  updateBrBeneficiaryField,
  updateBrCardHolderField,
  updateEurUserField,
  clientError,
  mutationErrorMessage,
  ngnSubmitError = null,
}: PayoutFormStepsProps) {
  const keFeeQuoteQuery = useKePayoutFeeQuoteQuery(
    kePayload.amount,
    payoutRail === 'kes' &&
      kePayload.channel === 'momo' &&
      (step === 2 || step === 4),
  )
  const paymentMethodOptions = payoutMethodOptions.map((methodOption) => ({
    label: methodOption,
    value: methodOption,
  }))
  const paymentMethodOptionsWithPlaceholder = [
    { label: 'Select payment method', value: '' },
    ...paymentMethodOptions,
  ]

  const amountValue =
    payoutRail === 'eur'
      ? eurPayload.amount
      : payoutRail === 'cpg'
        ? cpgPayload.amount
        : payoutRail === 'pix'
          ? brPayload.amount
          : payoutRail === 'ngn'
            ? ngnPayload.amount
            : payoutRail === 'cad'
              ? cadPayload.amount
              : payoutRail === 'kes'
                ? kePayload.amount
                : payoutRail === 'vnd'
                  ? vnPayload.amount
                : payoutRail === 'nuvion'
                  ? nuvionPayload.amount
                : payload.amount

  function setAmountValue(nextAmount: string) {
    if (payoutRail === 'eur') {
      setEurPayload((previousPayload) => ({
        ...previousPayload,
        amount: nextAmount,
      }))
      return
    }
    if (payoutRail === 'cpg') {
      setCpgPayload((previousPayload) => ({
        ...previousPayload,
        amount: nextAmount,
      }))
      return
    }
    if (payoutRail === 'pix') {
      setBrPayload((previousPayload) => ({
        ...previousPayload,
        amount: nextAmount,
      }))
      return
    }
    if (payoutRail === 'ngn') {
      setNgnPayload((previousPayload) => ({
        ...previousPayload,
        amount: nextAmount,
      }))
      return
    }
    if (payoutRail === 'cad') {
      setCadPayload((previousPayload) => ({
        ...previousPayload,
        amount: nextAmount,
      }))
      return
    }
    if (payoutRail === 'kes') {
      setKePayload((previousPayload) => ({
        ...previousPayload,
        amount: nextAmount,
      }))
      setNuvionPayload((previousPayload) => ({
        ...previousPayload,
        amount: nextAmount,
      }))
      setStablecoinQuote(null)
      return
    }
    if (payoutRail === 'vnd') {
      setVnPayload((previousPayload) => ({
        ...previousPayload,
        amount: nextAmount,
      }))
      return
    }
    if (payoutRail === 'nuvion') {
      setNuvionPayload((previousPayload) => ({
        ...previousPayload,
        amount: nextAmount,
      }))
      return
    }
    setPayload((previousPayload) => ({
      ...previousPayload,
      amount: nextAmount,
    }))
  }

  const amountPocketCaption =
    payoutRail === 'eur'
      ? `Settlement wallet: ${settlementCurrency || EUR_PAYOUT_SETTLEMENT_CURRENCY}`
      : payoutRail === 'cpg'
        ? 'India settlement pocket · on-chain USDT payout'
        : payoutRail === 'pix'
          ? 'Brazil (PIX) settlement pocket'
          : payoutRail === 'ngn'
            ? 'Nigeria settlement pocket · bank transfer payout'
            : payoutRail === 'cad'
              ? 'Canada settlement pocket · bank / Interac / bill payout'
              : payoutRail === 'kes'
                ? 'Kenya settlement pocket · USDT / USDC payout'
                : payoutRail === 'vnd'
                  ? 'Vietnam settlement pocket · MoMo e-wallet payout'
                : payoutRail === 'nuvion'
                  ? 'Own-currency payout'
                : undefined

  // Limits and balance live in the amount card — this only carries what the
  // card cannot show.
  const amountFootnote = (() => {
    if (!displayCurrency) {
      return 'Select a wallet to see amount limits.'
    }
    if (payoutRail === 'eur') {
      return `Your ${settlementCurrency || EUR_PAYOUT_SETTLEMENT_CURRENCY} wallet is debited at the quoted rate when you submit.`
    }
    if (payoutRail === 'ngn') {
      return 'Bank transfers cannot be reversed once submitted.'
    }
    if (payoutRail === 'cad') {
      return 'CAD payouts cannot be reversed once submitted.'
    }
    if (payoutRail === 'kes') {
      return 'Stablecoin payouts cannot be reversed once submitted.'
    }
    if (payoutRail === 'vnd') {
      return 'VND amounts are whole dong — no decimals. MoMo transfers cannot be reversed once submitted.'
    }
    if (payoutRail === 'nuvion') {
      return 'Payouts cannot be reversed once submitted.'
    }
    return null
  })()

  if (step < 2 || step > 4) {
    return null
  }

  return (
    <div className="payout-panel payout-panel--form">
      <div className="payout-panel-body">
        {step === 2 ? (
          <div className="payout-field-grid">
            <h2 className="payout-panel-section-title sm:col-span-2">Payout amount</h2>
            <p className="payout-panel-section-desc sm:col-span-2">
              {payoutRail === 'eur'
                ? `Enter how much EUR to send to the beneficiary IBAN. Settlement debits your ${settlementCurrency} wallet.`
                : payoutRail === 'cpg'
                  ? `Enter how much ${INDIA_PAYOUT_SETTLEMENT_CURRENCY} to send to the beneficiary crypto wallet.`
                  : payoutRail === 'pix'
                    ? 'Enter how much BRL to send via PIX from your Brazil wallet.'
                    : payoutRail === 'ngn'
                      ? 'Enter how much NGN to send from your Nigeria wallet to a bank account.'
                      : payoutRail === 'cad'
                        ? 'Enter how much CAD to send from your Canada wallet to a bank account, Interac email, or biller.'
                        : payoutRail === 'kes'
                          ? 'Enter how much KES to send from your Kenya wallet.'
                          : payoutRail === 'vnd'
                            ? 'Enter how much VND to send from your Vietnam wallet to a MoMo e-wallet. Whole dong only.'
                          : payoutRail === 'nuvion'
                            ? `Enter how much ${displayCurrency || 'funds'} to send from your ${displayCurrency || 'selected'} wallet.`
                        : 'Enter how much to send from the selected wallet.'}
            </p>

            <div className="sm:col-span-2">
              <PayoutAmountField
                currency={displayCurrency}
                value={amountValue}
                onChange={setAmountValue}
                minimumAmount={effectiveMinimumAmount}
                maximumAmount={effectiveMaximumAmount}
                availableLabel={formattedWalletBalance}
                caption={amountPocketCaption}
                integerOnly={payoutRail === 'vnd'}
                headerAction={
                  payoutRail === 'kes' &&
                  kePayload.channel === 'stablecoin' ? (
                    <StablecoinCoinPicker
                      currency={kePayload.stablecoinCurrency}
                      onChange={(coin) =>
                        setKePayload((previousPayload) => ({
                          ...previousPayload,
                          stablecoinCurrency: coin,
                        }))
                      }
                    />
                  ) : null
                }
              />
              {amountFootnote ? (
                <p className="payout-field-hint mt-3">{amountFootnote}</p>
              ) : null}
              {payoutRail === 'kes' && kePayload.channel === 'stablecoin' ? (
                <div className="mt-4">
                  <KesStablecoinQuoteCard
                    variant="bare"
                    amount={kePayload.amount}
                    currency={kePayload.stablecoinCurrency}
                    blockedReason={
                      !Number.isFinite(Number(kePayload.amount))
                        ? 'Enter a valid amount to see the rate.'
                        : Number(kePayload.amount) < effectiveMinimumAmount
                          ? `The minimum is ${formatPayoutMoney(KENYA_PAYOUT_CURRENCY, String(effectiveMinimumAmount))}. Raise the amount to see the rate.`
                          : null
                    }
                    // Over the balance/limit: still show the rate, but the
                    // amount step will not let them continue.
                    notice={
                      effectiveMaximumAmount !== undefined &&
                      Number(kePayload.amount) > effectiveMaximumAmount
                        ? `You can send up to ${formatPayoutMoney(KENYA_PAYOUT_CURRENCY, String(effectiveMaximumAmount))} right now. Top up your KES wallet or lower the amount to continue.`
                        : null
                    }
                    setStablecoinQuote={setStablecoinQuote}
                  />
                </div>
              ) : null}
              {payoutRail === 'kes' && keFeeQuoteQuery.data?.feeAmount ? (
                <p className="payout-field-hint mt-2">
                  Estimated fee{' '}
                  {formatPayoutMoney(
                    keFeeQuoteQuery.data.feeCurrency?.trim().toUpperCase() ||
                      KENYA_PAYOUT_CURRENCY,
                    keFeeQuoteQuery.data.feeAmount,
                  )}
                  {keFeeQuoteQuery.data.debitAmount
                    ? ` · debit ${formatPayoutMoney(
                        KENYA_PAYOUT_CURRENCY,
                        keFeeQuoteQuery.data.debitAmount,
                      )}`
                    : ''}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          payoutRail === 'ngn' ? (
            <NgnBeneficiaryFields
              ngnPayload={ngnPayload}
              setNgnPayload={setNgnPayload}
            />
          ) : payoutRail === 'cad' ? (
            <CadBeneficiaryFields
              cadPayload={cadPayload}
              setCadPayload={setCadPayload}
            />
          ) : payoutRail === 'kes' ? (
            <KesBeneficiaryFields
              kePayload={kePayload}
              setKePayload={setKePayload}
              nuvionPayload={nuvionPayload}
              setNuvionPayload={setNuvionPayload}
              nuvionEntityApproved={nuvionEntityApproved}
              setStablecoinQuote={setStablecoinQuote}
            />
          ) : payoutRail === 'vnd' ? (
            <VnBeneficiaryFields
              vnPayload={vnPayload}
              setVnPayload={setVnPayload}
            />
          ) : payoutRail === 'nuvion' ? (
            <NuvionBeneficiaryFields
              nuvionPayload={nuvionPayload}
              setNuvionPayload={setNuvionPayload}
            />
          ) : payoutRail === 'eur' ? (
            <div className="payout-field-grid">
              <h2 className="payout-panel-section-title sm:col-span-2">
                Beneficiary bank account
              </h2>
              <p className="payout-panel-section-desc sm:col-span-2">
                Enter the IBAN that will receive this EUR payout.
              </p>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">IBAN</span>
                <Input
                  placeholder="FR76 3000 6000 0112 3456 7890 185"
                  value={eurPayload.iban}
                  onChange={(event) =>
                    setEurPayload((previousPayload) => ({
                      ...previousPayload,
                      iban: event.target.value,
                    }))
                  }
                  className="payout-field-input"
                  autoCapitalize="characters"
                />
              </label>
            </div>
          ) : payoutRail === 'cpg' ? (
            <div className="payout-field-grid">
              <h2 className="payout-panel-section-title sm:col-span-2">
                Destination wallet
              </h2>
              <p className="payout-panel-section-desc sm:col-span-2">
                Enter the on-chain address and network for this USDT payout.
              </p>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">Network</span>
                <DropdownSelect
                  ariaLabel="Select blockchain network"
                  options={cpgNetworkDropdownOptions}
                  value={cpgPayload.networkSymbol}
                  onChange={(value) =>
                    setCpgPayload((previousPayload) => ({
                      ...previousPayload,
                      networkSymbol: value,
                    }))
                  }
                  className="payout-field-select w-full max-w-md"
                />
              </label>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">Wallet address</span>
                <Input
                  placeholder="Beneficiary wallet address"
                  value={cpgPayload.destinationAddress}
                  onChange={(event) =>
                    setCpgPayload((previousPayload) => ({
                      ...previousPayload,
                      destinationAddress: event.target.value,
                    }))
                  }
                  className="payout-field-input font-[ui-monospace,monospace] text-sm"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                />
              </label>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">Beneficiary name</span>
                <Input
                  placeholder="Jane Doe"
                  value={cpgPayload.beneficiaryName}
                  onChange={(event) =>
                    setCpgPayload((previousPayload) => ({
                      ...previousPayload,
                      beneficiaryName: event.target.value,
                    }))
                  }
                  className="payout-field-input"
                />
              </label>
            </div>
          ) : payoutRail === 'pix' ? (
            <div className="payout-field-grid payout-field-grid--two">
              <h2 className="payout-panel-section-title sm:col-span-2">
                PIX recipient
              </h2>
              <p className="payout-panel-section-desc sm:col-span-2">
                Enter the recipient PIX key and bank institution details. Confirm valid
                org codes with Transacty before going live.
              </p>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">PIX key</span>
                <Input
                  placeholder="CPF, email, phone, or random PIX key"
                  value={brPayload.benificiaryAccountInfo.number}
                  onChange={(event) =>
                    updateBrBeneficiaryField('number', event.target.value)
                  }
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">Confirm PIX key</span>
                <Input
                  placeholder="Re-enter the PIX key"
                  value={brPayload.confirmAccountNumber}
                  autoComplete="off"
                  onChange={(event) =>
                    setBrPayload((previousPayload) => ({
                      ...previousPayload,
                      confirmAccountNumber: event.target.value,
                    }))
                  }
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">Account holder name</span>
                <Input
                  placeholder="Recipient legal name"
                  value={brPayload.benificiaryAccountInfo.holderName}
                  onChange={(event) =>
                    updateBrBeneficiaryField('holderName', event.target.value)
                  }
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field">
                <span className="payout-field-label">Institution ID</span>
                <Input
                  placeholder="orgId"
                  value={brPayload.benificiaryAccountInfo.orgId}
                  onChange={(event) =>
                    updateBrBeneficiaryField('orgId', event.target.value)
                  }
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field">
                <span className="payout-field-label">Institution code</span>
                <Input
                  placeholder="orgCode"
                  value={brPayload.benificiaryAccountInfo.orgCode}
                  onChange={(event) =>
                    updateBrBeneficiaryField('orgCode', event.target.value)
                  }
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">Institution name</span>
                <Input
                  placeholder="Bank or institution name"
                  value={brPayload.benificiaryAccountInfo.orgName}
                  onChange={(event) =>
                    updateBrBeneficiaryField('orgName', event.target.value)
                  }
                  className="payout-field-input"
                />
              </label>
            </div>
          ) : (
            <div className="payout-field-grid payout-field-grid--two">
              <h2 className="payout-panel-section-title sm:col-span-2">Beneficiary account</h2>
              <p className="payout-panel-section-desc sm:col-span-2">
                Enter the recipient account that will receive this payout.
              </p>

              <label className="payout-field">
                <span className="payout-field-label">Account number</span>
                <Input
                  placeholder="Account number"
                  value={payload.benificiaryAccountInfo.number}
                  onChange={(event) => updateBeneficiaryField('number', event.target.value)}
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field">
                <span className="payout-field-label">Confirm account number</span>
                <Input
                  placeholder="Re-enter account number"
                  value={payload.confirmAccountNumber}
                  autoComplete="off"
                  onChange={(event) =>
                    setPayload((previousPayload) => ({
                      ...previousPayload,
                      confirmAccountNumber: event.target.value,
                    }))
                  }
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field">
                <span className="payout-field-label">Holder name</span>
                <Input
                  placeholder="Account holder name"
                  value={payload.benificiaryAccountInfo.holderName}
                  onChange={(event) =>
                    updateBeneficiaryField('holderName', event.target.value)
                  }
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">Payment method</span>
                <DropdownSelect
                  ariaLabel="Select payment method"
                  options={paymentMethodOptionsWithPlaceholder}
                  value={payload.benificiaryAccountInfo.orgCode}
                  onChange={(selectedMethod) => {
                    setPayload((previousPayload) => ({
                      ...previousPayload,
                      benificiaryAccountInfo: {
                        ...previousPayload.benificiaryAccountInfo,
                        orgName: selectedMethod,
                        orgCode: selectedMethod,
                        orgId: selectedMethod,
                      },
                    }))
                  }}
                  className="payout-field-select w-full max-w-md"
                />
              </label>
            </div>
          )
        ) : null}

        {step === 4 ? (
          payoutRail === 'ngn' ? (
            <div className="payout-field-grid">
              <h2 className="payout-panel-section-title sm:col-span-2">
                Review payout
              </h2>
              <p className="payout-panel-section-desc sm:col-span-2">
                Confirm the verified recipient before submitting. Bank transfers
                cannot be reversed once sent.
              </p>
              <div className="sm:col-span-2 rounded-lg border border-(--color-accent)/35 bg-(--color-card) p-4 [font-family:var(--font-body)] text-sm text-(--color-foreground)">
                <p>
                  <span className="text-(--color-secondary)">Amount:</span>{' '}
                  {ngnPayload.amount || '—'} {NIGERIA_PAYOUT_CURRENCY}
                </p>
                <p className="mt-2">
                  <span className="text-(--color-secondary)">Account name:</span>{' '}
                  {ngnPayload.accountName || '—'}
                </p>
                <p className="mt-2">
                  <span className="text-(--color-secondary)">
                    Account number:
                  </span>{' '}
                  {ngnPayload.accountNumber || '—'}
                </p>
                <p className="mt-2">
                  <span className="text-(--color-secondary)">Bank:</span>{' '}
                  {ngnPayload.bankName || ngnPayload.bankCode || '—'}
                </p>
              </div>
            </div>
          ) : payoutRail === 'kes' ? (
            <div className="payout-field-grid">
              <h2 className="payout-panel-section-title sm:col-span-2">
                Review payout
              </h2>
              <p className="payout-panel-section-desc sm:col-span-2">
                {kePayload.channel === 'bank'
                  ? 'Confirm the bank recipient before submitting. Transfers cannot be reversed once sent.'
                  : kePayload.channel === 'stablecoin'
                    ? 'Confirm the quote and destination before submitting. Quotes expire — refresh if needed.'
                  : 'Confirm the M-Pesa recipient before submitting. Transfers cannot be reversed once sent.'}
              </p>
              <div className="sm:col-span-2 rounded-lg border border-(--color-accent)/35 bg-(--color-card) p-4 [font-family:var(--font-body)] text-sm text-(--color-foreground)">
                {kePayload.channel === 'bank' ? (
                  <>
                    <p>
                      <span className="text-(--color-secondary)">Amount:</span>{' '}
                      {nuvionPayload.amount || kePayload.amount || '—'}{' '}
                      {KENYA_PAYOUT_CURRENCY}
                    </p>
                    <p className="mt-2">
                      <span className="text-(--color-secondary)">
                        Beneficiary:
                      </span>{' '}
                      {nuvionPayload.accountHolderName || '—'}
                    </p>
                    <p className="mt-2">
                      <span className="text-(--color-secondary)">Bank:</span>{' '}
                      {nuvionPayload.bankName ||
                        nuvionPayload.bankCode ||
                        '—'}
                    </p>
                    <p className="mt-2">
                      <span className="text-(--color-secondary)">Account:</span>{' '}
                      {nuvionPayload.accountNumber || '—'}
                    </p>
                    <p className="mt-2">
                      <span className="text-(--color-secondary)">Narration:</span>{' '}
                      {nuvionPayload.narration || '—'}
                    </p>
                  </>
                ) : kePayload.channel === 'stablecoin' ? (
                  <>
                    <p>
                      <span className="text-(--color-secondary)">KES amount:</span>{' '}
                      {kePayload.amount || '—'} {KENYA_PAYOUT_CURRENCY}
                    </p>
                    {/* Live quote: refreshes before it expires and after a failed submit. */}
                    <div className="my-3">
                      <KesStablecoinQuoteCard
                        variant="compact"
                        amount={kePayload.amount}
                        currency={kePayload.stablecoinCurrency}
                        setStablecoinQuote={setStablecoinQuote}
                      />
                    </div>
                    <p className="mt-2">
                      <span className="text-(--color-secondary)">Network:</span>{' '}
                      {stablecoinNetworkLabel(kePayload.stablecoinCurrency)}
                    </p>
                    <p className="mt-2">
                      <span className="text-(--color-secondary)">Beneficiary:</span>{' '}
                      {kePayload.accountName || '—'}
                    </p>
                    <p className="mt-2 break-all">
                      <span className="text-(--color-secondary)">Address:</span>{' '}
                      {kePayload.recipientAddress || '—'}
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      <span className="text-(--color-secondary)">Amount:</span>{' '}
                      {kePayload.amount || '—'} {KENYA_PAYOUT_CURRENCY}
                    </p>
                    <p className="mt-2">
                      <span className="text-(--color-secondary)">Recipient:</span>{' '}
                      {kePayload.accountName || '—'}
                    </p>
                    <p className="mt-2">
                      <span className="text-(--color-secondary)">M-Pesa:</span>{' '}
                      {kePayload.accountNumber || '—'}
                    </p>
                    {keFeeQuoteQuery.data?.feeAmount ? (
                      <p className="mt-2">
                        <span className="text-(--color-secondary)">Est. fee:</span>{' '}
                        {formatPayoutMoney(
                          keFeeQuoteQuery.data.feeCurrency?.trim().toUpperCase() ||
                            KENYA_PAYOUT_CURRENCY,
                          keFeeQuoteQuery.data.feeAmount,
                        )}
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          ) : payoutRail === 'nuvion' ? (
            <div className="payout-field-grid">
              <h2 className="payout-panel-section-title sm:col-span-2">
                Review payout
              </h2>
              <p className="payout-panel-section-desc sm:col-span-2">
                Confirm the beneficiary destination before submitting. Transfers
                cannot be reversed once sent.
              </p>
              <div className="sm:col-span-2 rounded-lg border border-(--color-accent)/35 bg-(--color-card) p-4 [font-family:var(--font-body)] text-sm text-(--color-foreground)">
                <p>
                  <span className="text-(--color-secondary)">Amount:</span>{' '}
                  {nuvionPayload.amount || '—'} {displayCurrency || '—'}
                </p>
                <p className="mt-2">
                  <span className="text-(--color-secondary)">Destination:</span>{' '}
                  {nuvionPayload.destinationType || '—'}
                </p>
                <p className="mt-2">
                  <span className="text-(--color-secondary)">Beneficiary:</span>{' '}
                  {nuvionPayload.accountHolderName || '—'}
                </p>
                <p className="mt-2">
                  <span className="text-(--color-secondary)">Relationship:</span>{' '}
                  {nuvionPayload.relationship || 'vendor'}
                </p>
                <p className="mt-2">
                  <span className="text-(--color-secondary)">Narration:</span>{' '}
                  {nuvionPayload.narration || '—'}
                </p>
              </div>
            </div>
          ) : payoutRail === 'cad' ? (
            <div className="payout-field-grid">
              <h2 className="payout-panel-section-title sm:col-span-2">
                Review payout
              </h2>
              <p className="payout-panel-section-desc sm:col-span-2">
                Confirm the CAD recipient before submitting. Transfers cannot be
                reversed once sent.
              </p>
              <div className="sm:col-span-2 rounded-lg border border-(--color-accent)/35 bg-(--color-card) p-4 [font-family:var(--font-body)] text-sm text-(--color-foreground)">
                <p>
                  <span className="text-(--color-secondary)">Amount:</span>{' '}
                  {cadPayload.amount || '—'} {CANADA_PAYOUT_CURRENCY}
                </p>
                <p className="mt-2">
                  <span className="text-(--color-secondary)">Method:</span>{' '}
                  {cadPayload.rail === 'bank'
                    ? 'Canadian bank account'
                    : cadPayload.rail === 'interac_email'
                      ? 'Interac email'
                      : 'Bill pay'}
                </p>
                {cadPayload.rail === 'bank' ? (
                  <>
                    <p className="mt-2">
                      <span className="text-(--color-secondary)">
                        Account name:
                      </span>{' '}
                      {cadPayload.bank.accountName || '—'}
                    </p>
                    <p className="mt-2">
                      <span className="text-(--color-secondary)">
                        Account:
                      </span>{' '}
                      {cadPayload.bank.institutionNumber}/
                      {cadPayload.bank.transitNumber}/
                      {cadPayload.bank.accountNumber || '—'}
                    </p>
                  </>
                ) : cadPayload.rail === 'interac_email' ? (
                  <>
                    <p className="mt-2">
                      <span className="text-(--color-secondary)">
                        Recipient:
                      </span>{' '}
                      {cadPayload.interac.name || '—'}
                    </p>
                    <p className="mt-2">
                      <span className="text-(--color-secondary)">Email:</span>{' '}
                      {cadPayload.interac.email || '—'}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-2">
                      <span className="text-(--color-secondary)">Biller:</span>{' '}
                      {cadPayload.bill.billerName || cadPayload.bill.billerId || '—'}
                    </p>
                    <p className="mt-2">
                      <span className="text-(--color-secondary)">
                        Account number:
                      </span>{' '}
                      {cadPayload.bill.accountNumber || '—'}
                    </p>
                  </>
                )}
              </div>
            </div>
          ) : payoutRail === 'cpg' ? (
            <div className="payout-field-grid">
              <h2 className="payout-panel-section-title sm:col-span-2">Review payout</h2>
              <p className="payout-panel-section-desc sm:col-span-2">
                Confirm the USDT amount, network, and destination address before submitting.
                Fees may apply and will be shown after creation when returned by the API.
              </p>
              <div className="sm:col-span-2 rounded-lg border border-(--color-accent)/35 bg-(--color-card) p-4 [font-family:var(--font-body)] text-sm text-(--color-foreground)">
                <p>
                  <span className="text-(--color-secondary)">Amount:</span>{' '}
                  {cpgPayload.amount || '—'} {INDIA_PAYOUT_SETTLEMENT_CURRENCY}
                </p>
                <p className="mt-2">
                  <span className="text-(--color-secondary)">Network:</span>{' '}
                  {cpgPayload.networkSymbol || '—'}
                </p>
                <p className="mt-2 break-all">
                  <span className="text-(--color-secondary)">Address:</span>{' '}
                  {cpgPayload.destinationAddress || '—'}
                </p>
                <p className="mt-2">
                  <span className="text-(--color-secondary)">Beneficiary:</span>{' '}
                  {cpgPayload.beneficiaryName || '—'}
                </p>
              </div>
            </div>
          ) : payoutRail === 'eur' ? (
            <div className="payout-field-grid payout-field-grid--two">
              <h2 className="payout-panel-section-title sm:col-span-2">
                Beneficiary identity
              </h2>
              <p className="payout-panel-section-desc sm:col-span-2">
                Required for Europe Open Banking payout compliance.
              </p>

              <label className="payout-field">
                <span className="payout-field-label">First name</span>
                <Input
                  placeholder="Jane"
                  value={eurPayload.userDetails.firstName}
                  onChange={(event) => updateEurUserField('firstName', event.target.value)}
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field">
                <span className="payout-field-label">Last name</span>
                <Input
                  placeholder="Doe"
                  value={eurPayload.userDetails.lastName}
                  onChange={(event) => updateEurUserField('lastName', event.target.value)}
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">Email</span>
                <Input
                  placeholder="beneficiary@example.com"
                  value={eurPayload.userDetails.email}
                  onChange={(event) => updateEurUserField('email', event.target.value)}
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field">
                <span className="payout-field-label">Country</span>
                <DropdownSelect
                  ariaLabel="Select beneficiary country"
                  options={eurPayoutCountryOptionsWithPlaceholder}
                  value={eurPayload.userDetails.country}
                  onChange={(value) => updateEurUserField('country', value)}
                  className="payout-field-select w-full"
                />
              </label>

              <label className="payout-field">
                <span className="payout-field-label">Date of birth</span>
                <Input
                  type="date"
                  value={eurPayload.userDetails.dob}
                  onChange={(event) => updateEurUserField('dob', event.target.value)}
                  className="payout-field-input"
                />
              </label>
            </div>
          ) : payoutRail === 'vnd' ? (
            <div className="payout-field-grid payout-field-grid--two">
              <h2 className="payout-panel-section-title sm:col-span-2">
                Sender details
              </h2>
              <p className="payout-panel-section-desc sm:col-span-2">
                Identifies who initiated this Vietnam payout.
              </p>

              <div className="sm:col-span-2 rounded-lg border border-(--color-accent)/35 bg-(--color-card) p-4 [font-family:var(--font-body)] text-sm text-(--color-foreground)">
                <p>
                  <span className="text-(--color-secondary)">Amount:</span>{' '}
                  {vnPayload.amount ? formatVndAmount(vnPayload.amount) : '—'}{' '}
                  {VIETNAM_PAYOUT_CURRENCY}
                </p>
                <p className="mt-2">
                  <span className="text-(--color-secondary)">Recipient:</span>{' '}
                  {vnPayload.benificiaryAccountInfo.holderName || '—'}
                </p>
                <p className="mt-2">
                  <span className="text-(--color-secondary)">MoMo number:</span>{' '}
                  {vnPayload.benificiaryAccountInfo.number || '—'}
                </p>
              </div>

              <label className="payout-field">
                <span className="payout-field-label">First name</span>
                <Input
                  placeholder="Nguyen"
                  value={vnPayload.cardHolderInfo.firstName}
                  onChange={(event) =>
                    setVnPayload((previous) => ({
                      ...previous,
                      cardHolderInfo: {
                        ...previous.cardHolderInfo,
                        firstName: event.target.value,
                      },
                    }))
                  }
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field">
                <span className="payout-field-label">Last name</span>
                <Input
                  placeholder="Van A"
                  value={vnPayload.cardHolderInfo.lastName}
                  onChange={(event) =>
                    setVnPayload((previous) => ({
                      ...previous,
                      cardHolderInfo: {
                        ...previous.cardHolderInfo,
                        lastName: event.target.value,
                      },
                    }))
                  }
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">Email</span>
                <Input
                  placeholder="customer@example.com"
                  value={vnPayload.cardHolderInfo.email}
                  onChange={(event) =>
                    setVnPayload((previous) => ({
                      ...previous,
                      cardHolderInfo: {
                        ...previous.cardHolderInfo,
                        email: event.target.value,
                      },
                    }))
                  }
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">Phone</span>
                <Input
                  placeholder="0901234567"
                  value={vnPayload.cardHolderInfo.phone}
                  onChange={(event) =>
                    setVnPayload((previous) => ({
                      ...previous,
                      cardHolderInfo: {
                        ...previous.cardHolderInfo,
                        phone: event.target.value,
                      },
                    }))
                  }
                  className="payout-field-input"
                />
              </label>
            </div>
          ) : payoutRail === 'pix' ? (
            <div className="payout-field-grid payout-field-grid--two">
              <h2 className="payout-panel-section-title sm:col-span-2">
                Originator identity
              </h2>
              <p className="payout-panel-section-desc sm:col-span-2">
                Required for Brazil PIX payout compliance (Travel Rule).
              </p>

              <label className="payout-field">
                <span className="payout-field-label">First name</span>
                <Input
                  placeholder="First name"
                  value={brPayload.cardHolderInfo.firstName}
                  onChange={(event) =>
                    updateBrCardHolderField('firstName', event.target.value)
                  }
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field">
                <span className="payout-field-label">Last name</span>
                <Input
                  placeholder="Last name"
                  value={brPayload.cardHolderInfo.lastName}
                  onChange={(event) =>
                    updateBrCardHolderField('lastName', event.target.value)
                  }
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">Email</span>
                <Input
                  placeholder="Email address"
                  value={brPayload.cardHolderInfo.email}
                  onChange={(event) =>
                    updateBrCardHolderField('email', event.target.value)
                  }
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">Phone</span>
                <Input
                  placeholder="+5511999999999"
                  value={brPayload.cardHolderInfo.phone}
                  onChange={(event) =>
                    updateBrCardHolderField('phone', event.target.value)
                  }
                  className="payout-field-input"
                />
              </label>
            </div>
          ) : (
            <div className="payout-field-grid payout-field-grid--two">
              <h2 className="payout-panel-section-title sm:col-span-2">Sender identity</h2>
              <p className="payout-panel-section-desc sm:col-span-2">
                This information identifies who initiated the payout request.
              </p>

              <label className="payout-field">
                <span className="payout-field-label">First name</span>
                <Input
                  placeholder="First name"
                  value={payload.cardHolderInfo.firstName}
                  onChange={(event) => updateCardHolderField('firstName', event.target.value)}
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field">
                <span className="payout-field-label">Last name</span>
                <Input
                  placeholder="Last name"
                  value={payload.cardHolderInfo.lastName}
                  onChange={(event) => updateCardHolderField('lastName', event.target.value)}
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">Email</span>
                <Input
                  placeholder="Email address"
                  value={payload.cardHolderInfo.email}
                  onChange={(event) => updateCardHolderField('email', event.target.value)}
                  className="payout-field-input"
                />
              </label>

              <label className="payout-field sm:col-span-2">
                <span className="payout-field-label">Phone</span>
                <Input
                  placeholder="Phone number"
                  value={payload.cardHolderInfo.phone}
                  onChange={(event) => updateCardHolderField('phone', event.target.value)}
                  className="payout-field-input"
                />
              </label>
            </div>
          )
        ) : null}

        {ngnSubmitError?.code === 'insufficient_balance' ? (
          <div className="payout-alert" role="alert">
            <p>{NGN_INSUFFICIENT_BALANCE_COPY}</p>
            <p className="payout-alert-meta">
              NGN wallet balance:{' '}
              <strong>{ngnSubmitError.formattedBalance}</strong>
            </p>
          </div>
        ) : ngnSubmitError?.code === 'payout_failed' ? (
          <p className="payout-alert" role="alert">
            {NGN_PAYOUT_FAILED_COPY}
          </p>
        ) : clientError ? (
          <p className="payout-alert">{clientError}</p>
        ) : null}
        {mutationErrorMessage && !ngnSubmitError ? (
          <p className="payout-alert">{mutationErrorMessage}</p>
        ) : null}
      </div>
    </div>
  )
}
