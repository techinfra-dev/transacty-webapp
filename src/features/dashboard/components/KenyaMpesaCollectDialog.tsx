import { useEffect, useMemo, useState } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { Input } from '../../../components/ui/Input.tsx'
import { useTransactionDetailModalStore } from '../../../store/transactionDetailModalStore.ts'
import {
  useCreateKeCollectMutation,
  useKeCollectQuery,
} from '../hooks/useKeCollectMutations.ts'
import type { KeCollectInstance } from '../services/keCollectSchemas.ts'
import {
  KENYA_COLLECT_MAX_AMOUNT,
  KENYA_COLLECT_MIN_AMOUNT,
  KENYA_PAYOUT_CURRENCY,
  isValidKenyaMsisdn,
  normalizeKenyaMsisdn,
} from '../utils/kenyaMarket.ts'

type KenyaMpesaCollectDialogProps = {
  isOpen: boolean
  onClose: () => void
}

function instructionText(created: KeCollectInstance) {
  const info = created.paymentInstructions
  return (
    info?.message?.trim() ||
    info?.instructions?.trim() ||
    info?.content?.trim() ||
    ''
  )
}

type CollectPhase = 'waiting' | 'paid' | 'failed'

function humanizeStatus(status: string) {
  const text = status.replace(/[_-]+/g, ' ').trim()
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : 'Pending'
}

function formatKes(amount: string | number | null | undefined) {
  const value = Number(amount)
  if (amount == null || !Number.isFinite(value)) return '—'
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function useSecondsSince(timestamp: number, active: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [active])
  return timestamp ? Math.max(0, Math.floor((now - timestamp) / 1000)) : 0
}

const COLLECT_STEPS = ['Prompt sent', 'Payer approves', 'Wallet credited']

function CollectStatusPanel({
  created,
  phone,
}: {
  created: KeCollectInstance
  phone: string
}) {
  const openTransactionDetail = useTransactionDetailModalStore(
    (state) => state.openTransactionDetail,
  )
  const [copied, setCopied] = useState(false)
  const transactionId = created.transactionId ?? created.id ?? ''
  const collectQuery = useKeCollectQuery(transactionId, Boolean(transactionId))
  const latest = collectQuery.data ?? created
  const status = latest.status?.trim().toLowerCase() || 'pending'
  const settled = (latest as { settled?: boolean }).settled === true
  const isPaid =
    status === 'credited' ||
    status === 'settled' ||
    status === 'success' ||
    settled
  const isFailed =
    status === 'failed' ||
    status === 'expired' ||
    status === 'cancelled' ||
    status === 'canceled'
  const phase: CollectPhase = isPaid ? 'paid' : isFailed ? 'failed' : 'waiting'
  const instructions = instructionText(latest)
  const reference = latest.reference || latest.merchantReference || ''
  const secondsAgo = useSecondsSince(
    collectQuery.dataUpdatedAt,
    phase === 'waiting',
  )
  // Step index reached: 0 = prompt sent, 2 = credited.
  const reached = phase === 'paid' ? 2 : 1

  const heading =
    phase === 'paid'
      ? 'Payment received'
      : phase === 'failed'
        ? 'Collect did not complete'
        : 'Waiting for the payer'
  const subtext =
    phase === 'paid'
      ? 'The KES wallet has been credited.'
      : phase === 'failed'
        ? 'The payer did not approve in time or the prompt failed. You can create another collect.'
        : `An M-Pesa prompt was sent${phone ? ` to ${phone}` : ''}. It updates here once they approve.`

  async function copyReference() {
    if (!reference) return
    try {
      await navigator.clipboard.writeText(reference)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard can be blocked; the reference stays selectable.
    }
  }

  return (
    <div className="ke-collect" data-phase={phase}>
      <div className="ke-collect-hero">
        <span className="ke-collect-orb" aria-hidden>
          {phase === 'paid' ? (
            <svg viewBox="0 0 24 24" width="20" height="20">
              <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : phase === 'failed' ? (
            <svg viewBox="0 0 24 24" width="18" height="18">
              <path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="18" height="18">
              <rect x="7" y="3" width="10" height="18" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M11 17.5h2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          )}
        </span>
        <div className="ke-collect-hero-text">
          <p className="ke-collect-heading">{heading}</p>
          <p className="ke-collect-sub">{subtext}</p>
        </div>
        <span className="ke-collect-pill">{humanizeStatus(status)}</span>
      </div>

      <ol className="ke-collect-steps" aria-label="Collect progress">
        {COLLECT_STEPS.map((label, index) => {
          const state =
            phase === 'failed' && index === 1
              ? 'failed'
              : index < reached || (phase === 'paid' && index === reached)
                ? 'done'
                : index === reached && phase === 'waiting'
                  ? 'active'
                  : 'todo'
          return (
            <li key={label} className="ke-collect-step" data-state={state}>
              <span className="ke-collect-step-dot" aria-hidden />
              <span>{label}</span>
            </li>
          )
        })}
      </ol>

      {instructions ? <p className="ke-collect-note">{instructions}</p> : null}

      <dl className="ke-collect-details">
        <div>
          <dt>Amount</dt>
          <dd className="ke-collect-amount">
            {formatKes(latest.amount)}{' '}
            <small>{latest.currency?.toUpperCase() || KENYA_PAYOUT_CURRENCY}</small>
          </dd>
        </div>
        <div>
          <dt>Reference</dt>
          <dd className="ke-collect-ref">
            <span title={reference}>{reference || '—'}</span>
            {reference ? (
              <button
                type="button"
                className="ke-collect-copy"
                onClick={() => void copyReference()}
              >
                {copied ? 'Copied' : 'Copy'}
              </button>
            ) : null}
          </dd>
        </div>
      </dl>

      <div className="ke-collect-foot">
        {phase === 'waiting' ? (
          <span
            className="ke-collect-live"
            data-fetching={collectQuery.isFetching ? 'true' : 'false'}
            aria-live="off"
          >
            <i aria-hidden />
            Checking automatically
            {collectQuery.dataUpdatedAt ? ` · updated ${secondsAgo}s ago` : ''}
          </span>
        ) : (
          <span />
        )}
        {transactionId ? (
          <button
            type="button"
            className="ke-collect-link"
            onClick={() => openTransactionDetail(transactionId)}
          >
            View transaction →
          </button>
        ) : null}
      </div>
    </div>
  )
}

export function KenyaMpesaCollectDialog({
  isOpen,
  onClose,
}: KenyaMpesaCollectDialogProps) {
  const createMutation = useCreateKeCollectMutation()
  const [amount, setAmount] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [accountName, setAccountName] = useState('')
  const [merchantReference, setMerchantReference] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<KeCollectInstance | null>(null)

  const amountHint = useMemo(
    () =>
      `Limits: ${KENYA_COLLECT_MIN_AMOUNT.toLocaleString('en-US')} – ${KENYA_COLLECT_MAX_AMOUNT.toLocaleString('en-US')} ${KENYA_PAYOUT_CURRENCY}.`,
    [],
  )

  function resetForm() {
    setAmount('')
    setAccountNumber('')
    setAccountName('')
    setMerchantReference('')
    setDescription('')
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
    const parsedAmount = Number(amount.trim().replace(/,/g, ''))
    if (
      !Number.isFinite(parsedAmount) ||
      parsedAmount < KENYA_COLLECT_MIN_AMOUNT ||
      parsedAmount > KENYA_COLLECT_MAX_AMOUNT
    ) {
      setError(
        `Amount must be between ${KENYA_COLLECT_MIN_AMOUNT} and ${KENYA_COLLECT_MAX_AMOUNT.toLocaleString('en-US')} KES.`,
      )
      return
    }
    if (!accountName.trim()) {
      setError('Enter the payer name.')
      return
    }
    if (!isValidKenyaMsisdn(accountNumber)) {
      setError('Enter a valid Kenyan M-Pesa number (2547… or 07…).')
      return
    }

    try {
      const response = await createMutation.mutateAsync({
        amount: parsedAmount.toFixed(2),
        accountNumber: normalizeKenyaMsisdn(accountNumber),
        accountName: accountName.trim(),
        merchantReference: merchantReference.trim() || undefined,
        description: description.trim() || undefined,
      })
      setCreated(response)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create M-Pesa collect.',
      )
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={handleClose}
      title={created ? 'M-Pesa collect created' : 'Kenya M-Pesa collect'}
      description={
        created
          ? 'Live status of this M-Pesa request.'
          : `Create a live M-Pesa collect. ${amountHint}`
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
              <span className="relative inline-grid place-items-center">
                <span className={createMutation.isPending ? 'invisible' : undefined}>
                  Create collect
                </span>
                {createMutation.isPending ? (
                  <span
                    className="absolute h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current"
                    role="status"
                    aria-label="Creating collect"
                  />
                ) : null}
              </span>
            </Button>
          ) : (
            <Button
              className="px-4"
              onClick={resetForm}
            >
              Create another
            </Button>
          )}
        </div>
      }
    >
      {created ? (
        <CollectStatusPanel created={created} phone={accountNumber} />
      ) : (
        <div className="space-y-3">
          {error ? (
            <p className="rounded-lg bg-rose-50 px-3 py-2 [font-family:var(--font-body)] text-sm text-rose-800">
              {error}
            </p>
          ) : null}
          <div>
            <label className="settings-hint" htmlFor="ke-collect-amount">
              Amount (KES)
            </label>
            <Input
              id="ke-collect-amount"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="500.00"
              inputMode="decimal"
              className="mt-1"
              disabled={createMutation.isPending}
            />
          </div>
          <div>
            <label className="settings-hint" htmlFor="ke-collect-name">
              Payer name
            </label>
            <Input
              id="ke-collect-name"
              value={accountName}
              onChange={(event) => setAccountName(event.target.value)}
              placeholder="Jane Doe"
              className="mt-1"
              disabled={createMutation.isPending}
            />
          </div>
          <div>
            <label className="settings-hint" htmlFor="ke-collect-phone">
              M-Pesa number
            </label>
            <Input
              id="ke-collect-phone"
              value={accountNumber}
              onChange={(event) =>
                setAccountNumber(event.target.value.replace(/[^\d+]/g, ''))
              }
              onBlur={() =>
                setAccountNumber((previous) => normalizeKenyaMsisdn(previous))
              }
              placeholder="254712345678"
              inputMode="tel"
              className="mt-1"
              disabled={createMutation.isPending}
            />
          </div>
          <div>
            <label className="settings-hint" htmlFor="ke-collect-ref">
              Reference (optional)
            </label>
            <Input
              id="ke-collect-ref"
              value={merchantReference}
              onChange={(event) => setMerchantReference(event.target.value)}
              placeholder="order-42"
              className="mt-1"
              disabled={createMutation.isPending}
            />
          </div>
          <div>
            <label className="settings-hint" htmlFor="ke-collect-desc">
              Description (optional)
            </label>
            <Input
              id="ke-collect-desc"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Invoice 42"
              className="mt-1"
              disabled={createMutation.isPending}
            />
          </div>
        </div>
      )}
    </Dialog>
  )
}
