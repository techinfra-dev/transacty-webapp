import { useMemo, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { getSafeHttpsUrl } from '../../../utils/safeUrl.ts'
import { Button } from '../../../components/ui/Button.tsx'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { DropdownSelect } from '../../../components/ui/DropdownSelect.tsx'
import { Input } from '../../../components/ui/Input.tsx'
import { useCreateVnPayinMutation } from '../hooks/useVnPayinMutations.ts'
import type { VnPayinResponse, VnPayinMethod } from '../services/vnPayinSchemas.ts'
import { useTransactionDetailModalStore } from '../../../store/transactionDetailModalStore.ts'
import {
  VIETNAM_MAX_AMOUNT,
  VIETNAM_MIN_AMOUNT,
  VIETNAM_PAYIN_METHODS,
  formatVndAmount,
  isValidVndAmount,
  sanitizeVndAmount,
} from '../utils/vietnamMarket.ts'
import { merchantTimeZoneOption } from '../../../utils/merchantDateFormat.ts'

type VietnamPayinDialogProps = {
  isOpen: boolean
  onClose: () => void
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      type="button"
      variant="ghost"
      className="dash-btn-outline shrink-0 px-3"
      onClick={() => {
        void navigator.clipboard.writeText(value).then(() => {
          setCopied(true)
          window.setTimeout(() => setCopied(false), 1400)
        })
      }}
    >
      {copied ? 'Copied' : 'Copy'}
    </Button>
  )
}

function PaymentInfoPanel({ created }: { created: VnPayinResponse }) {
  const openTransactionDetail = useTransactionDetailModalStore(
    (state) => state.openTransactionDetail,
  )
  const info = created.paymentInfo
  const transactionId = created.transactionId ?? created.id

  const qrValue = info?.qrCode?.trim() || null
  // API-supplied URL: enforce https so a `javascript:` payload cannot execute.
  const redirectUrl = getSafeHttpsUrl(info?.redirectUrl)
  const payeeName = info?.payeeName?.trim() || null
  const payeePhone = info?.payeePhone?.trim() || null
  const matchCode = info?.matchCode?.trim() || null

  const expiresLabel = useMemo(() => {
    if (!created.expiresAt) return null
    const date = new Date(created.expiresAt)
    if (Number.isNaN(date.getTime())) return created.expiresAt
    return date.toLocaleString('en-US', {
      ...merchantTimeZoneOption(),
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  }, [created.expiresAt])

  return (
    <div className="space-y-4">
      <p className="[font-family:var(--font-body)] text-sm text-(--dash-fg-muted)">
        Status is{' '}
        <span className="capitalize text-(--dash-fg)">
          {created.status || 'pending'}
        </span>
        . Money credits after the customer pays — do not treat this as settled
        yet. Unpaid pay-ins are closed as failed after 24 hours.
      </p>

      {redirectUrl ? (
        <a
          href={redirectUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="dash-btn-primary inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm"
        >
          Pay now
        </a>
      ) : null}

      {qrValue ? (
        <div className="space-y-3">
          <div
            role="img"
            aria-label="Vietnam payment QR code"
            className="w-fit rounded-lg border border-(--dash-border) bg-white p-2"
          >
            <QRCodeSVG value={qrValue} size={168} level="M" />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {payeeName ? (
              <div>
                <p className="settings-hint">Payee name</p>
                <p className="text-sm text-(--dash-fg)">{payeeName}</p>
              </div>
            ) : null}
            {payeePhone ? (
              <div>
                <p className="settings-hint">Payee phone</p>
                <p className="text-sm text-(--dash-fg)">{payeePhone}</p>
              </div>
            ) : null}
          </div>

          {matchCode ? (
            <div>
              <p className="settings-hint">Transfer reference</p>
              <div className="mt-1 flex flex-wrap items-start gap-2">
                <code className="min-w-0 flex-1 break-all rounded-lg border border-(--dash-border) bg-(--dash-surface-2) px-3 py-2 [font-family:ui-monospace,monospace] text-xs">
                  {matchCode}
                </code>
                <CopyButton value={matchCode} />
              </div>
              <p className="mt-1 [font-family:var(--font-body)] text-xs text-(--dash-fg-muted)">
                The customer must include this reference with the transfer.
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {!redirectUrl && !qrValue ? (
        <p className="[font-family:var(--font-body)] text-sm text-(--dash-fg-muted)">
          No payment instructions were returned. Check the transaction detail
          shortly.
        </p>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <p className="settings-hint">Amount</p>
          <p className="text-sm text-(--dash-fg)">
            {created.amount ? formatVndAmount(created.amount) : '—'}{' '}
            {created.currency?.toUpperCase() || 'VND'}
          </p>
        </div>
        <div>
          <p className="settings-hint">Expires</p>
          <p className="text-sm text-(--dash-fg)">{expiresLabel ?? '—'}</p>
        </div>
      </div>

      {transactionId ? (
        <Button
          type="button"
          className="dash-btn-primary"
          onClick={() => openTransactionDetail(transactionId)}
        >
          View transaction
        </Button>
      ) : null}
    </div>
  )
}

export function VietnamPayinDialog({ isOpen, onClose }: VietnamPayinDialogProps) {
  const createMutation = useCreateVnPayinMutation()
  const [method, setMethod] = useState<VnPayinMethod>('ACBVietQR')
  const [amount, setAmount] = useState('')
  const [returnUrl, setReturnUrl] = useState('https://')
  const [customerName, setCustomerName] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [personalId, setPersonalId] = useState('')
  const [deviceId, setDeviceId] = useState('')
  const [goodsName, setGoodsName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<VnPayinResponse | null>(null)

  function resetForm() {
    setMethod('ACBVietQR')
    setAmount('')
    setReturnUrl('https://')
    setCustomerName('')
    setCustomerEmail('')
    setCustomerPhone('')
    setPersonalId('')
    setDeviceId('')
    setGoodsName('')
    setError(null)
    setCreated(null)
    createMutation.reset()
  }

  function handleClose() {
    if (createMutation.isPending) return
    resetForm()
    onClose()
  }

  async function handleCreate() {
    setError(null)
    if (!isValidVndAmount(amount)) {
      setError(
        `Amount must be a whole number between ${formatVndAmount(VIETNAM_MIN_AMOUNT)} and ${formatVndAmount(VIETNAM_MAX_AMOUNT)} VND.`,
      )
      return
    }
    if (!personalId.trim()) {
      setError('Customer national ID number is required.')
      return
    }

    try {
      const response = await createMutation.mutateAsync({
        amount: sanitizeVndAmount(amount),
        paymentMethodCode: method,
        returnUrl: returnUrl.trim(),
        customer: {
          name: customerName.trim(),
          email: customerEmail.trim(),
          phone: customerPhone.trim(),
          deviceId: deviceId.trim() || 'dashboard',
          personalId: personalId.trim(),
        },
        goodsInfo: {
          name: goodsName.trim(),
        },
      })
      setCreated(response)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create Vietnam pay-in.',
      )
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={handleClose}
      title={created ? 'Vietnam pay-in created' : 'Vietnam VND pay-in'}
      description={
        created
          ? 'Show the payment instructions to the customer. Settlement credits the VND wallet after payment.'
          : `Create a one-time VND charge. Limits: ${formatVndAmount(VIETNAM_MIN_AMOUNT)} – ${formatVndAmount(VIETNAM_MAX_AMOUNT)} VND.`
      }
      maxWidthClassName="max-w-lg"
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" className="px-4" onClick={handleClose}>
            {created ? 'Done' : 'Cancel'}
          </Button>
          {!created ? (
            <Button
              className="px-4"
              onClick={() => void handleCreate()}
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? 'Creating…' : 'Create pay-in'}
            </Button>
          ) : (
            <Button
              className="px-4"
              onClick={() => {
                setCreated(null)
                createMutation.reset()
              }}
            >
              Create another
            </Button>
          )}
        </div>
      }
    >
      {created ? (
        <PaymentInfoPanel created={created} />
      ) : (
        <div className="space-y-3">
          <div>
            <label className="settings-hint" htmlFor="vn-payin-method">
              Payment method
            </label>
            <DropdownSelect
              ariaLabel="Select Vietnam payment method"
              options={[...VIETNAM_PAYIN_METHODS]}
              value={method}
              onChange={(value) => setMethod(value as VnPayinMethod)}
              className="mt-1 w-full"
            />
          </div>
          <div>
            <label className="settings-hint" htmlFor="vn-payin-amount">
              Amount (VND)
            </label>
            <Input
              id="vn-payin-amount"
              value={amount}
              onChange={(e) => setAmount(sanitizeVndAmount(e.target.value))}
              placeholder="150000"
              inputMode="numeric"
              className="mt-1"
              disabled={createMutation.isPending}
            />
            {amount ? (
              <p className="mt-1 [font-family:var(--font-body)] text-xs text-(--dash-fg-muted)">
                {formatVndAmount(amount)} ₫
              </p>
            ) : null}
          </div>
          <div>
            <label className="settings-hint" htmlFor="vn-payin-goods">
              Description
            </label>
            <Input
              id="vn-payin-goods"
              value={goodsName}
              onChange={(e) => setGoodsName(e.target.value)}
              placeholder="Invoice 42"
              className="mt-1"
              disabled={createMutation.isPending}
            />
          </div>
          <div>
            <label className="settings-hint" htmlFor="vn-payin-return">
              Return URL
            </label>
            <Input
              id="vn-payin-return"
              value={returnUrl}
              onChange={(e) => setReturnUrl(e.target.value)}
              placeholder="https://yourapp.com/payment/done"
              className="mt-1"
              disabled={createMutation.isPending}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="settings-hint" htmlFor="vn-payin-name">
                Customer name
              </label>
              <Input
                id="vn-payin-name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nguyen Van A"
                className="mt-1"
                disabled={createMutation.isPending}
              />
            </div>
            <div>
              <label className="settings-hint" htmlFor="vn-payin-email">
                Customer email
              </label>
              <Input
                id="vn-payin-email"
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="mt-1"
                disabled={createMutation.isPending}
              />
            </div>
            <div>
              <label className="settings-hint" htmlFor="vn-payin-phone">
                Customer phone
              </label>
              <Input
                id="vn-payin-phone"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="0901234567"
                inputMode="tel"
                className="mt-1"
                disabled={createMutation.isPending}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="settings-hint" htmlFor="vn-payin-personal-id">
                National ID number
              </label>
              <Input
                id="vn-payin-personal-id"
                value={personalId}
                onChange={(e) => setPersonalId(e.target.value)}
                placeholder="001099012345"
                className="mt-1"
                disabled={createMutation.isPending}
              />
              <p className="mt-1 [font-family:var(--font-body)] text-xs text-(--dash-fg-muted)">
                Required for all Vietnam pay-ins.
              </p>
            </div>
            <div className="sm:col-span-2">
              <label className="settings-hint" htmlFor="vn-payin-device">
                Device ID
              </label>
              <Input
                id="vn-payin-device"
                value={deviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                placeholder="dashboard"
                className="mt-1"
                disabled={createMutation.isPending}
              />
            </div>
          </div>
          {error ? (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 [font-family:var(--font-body)] text-sm text-rose-800">
              {error}
            </p>
          ) : null}
        </div>
      )}
    </Dialog>
  )
}
