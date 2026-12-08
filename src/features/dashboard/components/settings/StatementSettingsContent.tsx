import { useMemo, useState } from 'react'
import { LoadingSpinner } from '../../../../components/ui/LoadingSpinner.tsx'
import { usePortalEnvironmentStore } from '../../../../store/portalEnvironmentStore.ts'
import { useTransactionDetailModalStore } from '../../../../store/transactionDetailModalStore.ts'
import { useStatementQuery } from '../../hooks/useStatementQuery.ts'
import { downloadStatementCsv } from '../../services/statementService.ts'
import { downloadStatementAsCsv } from '../../utils/statementCsv.ts'
import {
  getStatementLineReference,
  type StatementAccount,
  type StatementLine,
} from '../../services/statementSchemas.ts'
import { validateReconciliationDateRange } from '../../utils/reconciliationDateUtils.ts'
import { isVisibleWallet } from '../../utils/balanceWalletUtils.ts'
import {
  getMerchantToday,
  inMerchantZone,
} from '../../../../utils/merchantDateFormat.ts'
import { ReportPeriodCaption } from './ReportPeriodCaption.tsx'
import { SettingsCard } from './SettingsCard.tsx'
import {
  settingsFieldInputClass,
  settingsFieldLabelClass,
} from './settingsFieldUtils.ts'

/** This month so far, as whole days in the merchant's time zone. */
function getDefaultDateRange() {
  const today = getMerchantToday()
  return { from: `${today.slice(0, 8)}01`, to: today }
}

/** `date` (UTC) shown in the statement's zone, i.e. the line's `dateLocal`. */
function formatStatementDate(value: string | undefined, timeZone?: string) {
  if (!value) {
    return '—'
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return date.toLocaleString(
    'en-US',
    inMerchantZone(
      {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      },
      timeZone,
    ),
  )
}

function truncateId(id: string) {
  return id.length <= 12 ? id : `${id.slice(0, 8)}…${id.slice(-4)}`
}

function AccountHeaderCard({ account }: { account: StatementAccount }) {
  const currency = account.currency.trim().toUpperCase()
  const figures = [
    { label: 'Opening balance', value: account.openingBalance },
    { label: 'Total in', value: account.totalCredits },
    { label: 'Total out', value: account.totalDebits },
    { label: 'Total fees', value: account.totalFees },
    { label: 'Closing balance', value: account.closingBalance },
  ]

  return (
    <div className="settings-recon-summary-grid">
      {figures.map((figure) => (
        <div key={figure.label} className="settings-recon-summary-card">
          <p className="settings-recon-summary-label">
            {figure.label} · {currency}
          </p>
          <p className="settings-recon-summary-value">{figure.value ?? '—'}</p>
        </div>
      ))}
    </div>
  )
}

function StatementRow({
  line,
  timeZone,
}: {
  line: StatementLine
  timeZone?: string
}) {
  const openTransactionDetail = useTransactionDetailModalStore(
    (state) => state.openTransactionDetail,
  )
  const reference = getStatementLineReference(line)
  const transactionId = line.transactionId?.trim()

  return (
    <div className="settings-statement-table-row">
      <p className="settings-recon-table-muted">
        {formatStatementDate(line.date, timeZone)}
      </p>
      <p>{line.description ?? line.entryType ?? '—'}</p>
      <p className="settings-recon-table-mono" title={reference || undefined}>
        {reference ? (
          transactionId ? (
            <button
              type="button"
              className="dashboard-caption-link"
              onClick={() => openTransactionDetail(transactionId)}
            >
              {truncateId(reference)}
            </button>
          ) : (
            truncateId(reference)
          )
        ) : (
          '—'
        )}
      </p>
      <p className="num settings-recon-table-mono">{line.credit ?? '—'}</p>
      <p className="num settings-recon-table-mono">{line.debit ?? '—'}</p>
      <p className="num settings-recon-table-mono settings-recon-table-muted">
        {line.fee ?? '—'}
      </p>
      <p
        className="num settings-recon-table-mono"
        title={
          line.balanceBefore ? `Balance before: ${line.balanceBefore}` : undefined
        }
      >
        {line.balanceAfter ?? '—'}
      </p>
    </div>
  )
}

export function StatementSettingsContent() {
  const portalEnvironment = usePortalEnvironmentStore(
    (state) => state.environment,
  )
  const defaultRange = useMemo(() => getDefaultDateRange(), [])
  const [fromDate, setFromDate] = useState(defaultRange.from)
  const [toDate, setToDate] = useState(defaultRange.to)
  const [currency, setCurrency] = useState('')
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState<string | null>(null)

  const dateRangeValidation = useMemo(
    () => validateReconciliationDateRange(fromDate, toDate),
    [fromDate, toDate],
  )
  const rangeValid = dateRangeValidation.isValid

  const statementQuery = useStatementQuery({
    from: fromDate,
    to: toDate,
    currency: currency || undefined,
    enabled: rangeValid,
  })

  const accounts = useMemo(
    () =>
      (statementQuery.data?.accounts ?? []).filter((account) =>
        isVisibleWallet(account),
      ),
    [statementQuery.data?.accounts],
  )

  const currencyOptions = useMemo(
    () =>
      [
        ...new Set(
          (statementQuery.data?.accounts ?? []).map((account) =>
            account.currency.trim().toUpperCase(),
          ),
        ),
      ].sort(),
    [statementQuery.data?.accounts],
  )

  const statementTimeZone = statementQuery.data?.timezone
  const hasLines = accounts.some((account) => account.lines.length > 0)
  const canDownloadCsv =
    rangeValid &&
    !statementQuery.isPending &&
    !statementQuery.isError &&
    accounts.length > 0

  async function handleDownloadCsv() {
    if (!canDownloadCsv) {
      return
    }
    setDownloadError(null)
    setIsDownloading(true)
    try {
      try {
        await downloadStatementCsv({
          environment: portalEnvironment,
          from: fromDate,
          to: toDate,
          currency: currency || undefined,
        })
      } catch {
        // Fall back to a client-built CSV if the server export is unavailable.
        downloadStatementAsCsv({
          statement: { ...statementQuery.data!, accounts },
          environment: portalEnvironment,
        })
      }
    } catch (error) {
      setDownloadError(
        error instanceof Error
          ? error.message
          : 'Unable to download the account statement.',
      )
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <div className="settings-recon-layout">
      <SettingsCard
        title="Statement range"
        description="Every money movement on your wallets, with fees and running balance. Maximum range is 93 days."
      >
        <div className="settings-recon-toolbar">
          <div className="settings-recon-date-grid">
            <label className="settings-field">
              <span className={settingsFieldLabelClass}>From</span>
              <input
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                className={settingsFieldInputClass}
              />
            </label>
            <label className="settings-field">
              <span className={settingsFieldLabelClass}>To</span>
              <input
                type="date"
                value={toDate}
                max={getMerchantToday()}
                onChange={(event) => setToDate(event.target.value)}
                className={settingsFieldInputClass}
              />
            </label>
            <label className="settings-field">
              <span className={settingsFieldLabelClass}>Currency</span>
              <select
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                className={settingsFieldInputClass}
              >
                <option value="">All currencies</option>
                {currencyOptions.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button
            type="button"
            className="settings-btn settings-btn--primary settings-recon-download-btn"
            disabled={!canDownloadCsv || isDownloading}
            onClick={handleDownloadCsv}
          >
            {isDownloading ? 'Downloading…' : 'Download CSV'}
          </button>
        </div>

        {rangeValid && statementQuery.data ? (
          <ReportPeriodCaption
            fromLocal={statementQuery.data.fromLocal}
            toLocal={statementQuery.data.toLocal}
            timeZone={statementQuery.data.timezone}
          />
        ) : null}
        {!rangeValid ? (
          <p className="settings-error settings-error--inline">
            {dateRangeValidation.errorMessage}
          </p>
        ) : null}
        {downloadError ? (
          <p className="settings-error settings-error--inline">{downloadError}</p>
        ) : null}
      </SettingsCard>

      {statementQuery.isPending && rangeValid ? (
        <div className="settings-loading">
          <LoadingSpinner label="Loading statement…" />
        </div>
      ) : statementQuery.isError ? (
        <p className="settings-error settings-error--inline">
          {statementQuery.error.message}
        </p>
      ) : accounts.length === 0 ? (
        <p className="settings-recon-empty">
          No account activity for this date range.
        </p>
      ) : (
        accounts.map((account) => (
          <div key={account.walletId ?? account.currency} className="space-y-3">
            <AccountHeaderCard account={account} />

            <article className="settings-card settings-recon-table-card">
              <div className="settings-statement-table-head">
                <p>Date</p>
                <p>Description</p>
                <p>Reference</p>
                <p className="num">Credit</p>
                <p className="num">Debit</p>
                <p className="num">Fee</p>
                <p className="num">Balance after</p>
              </div>
              <div className="settings-recon-table-body">
                {account.lines.length === 0 ? (
                  <p className="settings-recon-empty">
                    No movements for {account.currency.trim().toUpperCase()} in
                    this range.
                  </p>
                ) : (
                  account.lines.map((line) => (
                    <StatementRow
                      key={line.entryId}
                      line={line}
                      timeZone={statementTimeZone}
                    />
                  ))
                )}
              </div>
            </article>
          </div>
        ))
      )}

      {!statementQuery.isPending && accounts.length > 0 && !hasLines ? (
        <p className="settings-recon-empty">
          Balances carried forward — no movements in this range.
        </p>
      ) : null}
    </div>
  )
}
