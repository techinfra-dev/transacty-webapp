import type {
  StatementAccount,
  StatementResponse,
} from '../services/statementSchemas.ts'

/** Column order is fixed by the API contract — keep it in step with the server. */
const CSV_HEADERS = [
  'currency',
  'date_utc',
  'date_local',
  'description',
  'transaction_id',
  'transaction_type',
  'transaction_status',
  'rail',
  'merchant_reference',
  'provider_reference',
  'reference',
  'credit',
  'debit',
  'fee',
  'balance_before',
  'balance_after',
] as const

function escapeCsvCell(value: string) {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`
  }
  return value
}

function formatCsvDate(value: string | null | undefined) {
  if (!value) {
    return ''
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toISOString()
}

function row(cells: Array<string | null | undefined>) {
  return cells.map((cell) => escapeCsvCell(String(cell ?? ''))).join(',')
}

/**
 * Per currency: an Opening balance row, every movement, then a Closing balance
 * row whose credit/debit/fee columns carry the period totals.
 */
function buildAccountRows(account: StatementAccount) {
  const currency = account.currency.trim().toUpperCase()
  const rows: string[] = []

  rows.push(
    row([
      currency,
      '',
      '',
      'Opening balance',
      '', '', '', '', '', '', '',
      '', '', '',
      '',
      account.openingBalance,
    ]),
  )

  for (const line of account.lines) {
    rows.push(
      row([
        currency,
        formatCsvDate(line.date),
        line.dateLocal,
        line.description,
        line.transactionId,
        line.transactionType,
        line.transactionStatus,
        line.railLabel ?? line.rail,
        line.merchantReference,
        line.providerReference,
        line.reference,
        line.credit,
        line.debit,
        line.fee,
        line.balanceBefore,
        line.balanceAfter,
      ]),
    )
  }

  rows.push(
    row([
      currency,
      '',
      '',
      'Closing balance',
      '', '', '', '', '', '', '',
      account.totalCredits,
      account.totalDebits,
      account.totalFees,
      '',
      account.closingBalance,
    ]),
  )

  return rows
}

export function buildStatementCsv(statement: StatementResponse) {
  const lines = [
    CSV_HEADERS.join(','),
    ...statement.accounts.flatMap(buildAccountRows),
  ]
  return `${lines.join('\r\n')}\r\n`
}

export function downloadStatementAsCsv(params: {
  statement: StatementResponse
  environment: string
}) {
  if (params.statement.accounts.length === 0) {
    throw new Error('No statement data available to download.')
  }

  const csv = buildStatementCsv(params.statement)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `statement-${params.environment}.csv`
  link.click()
  window.URL.revokeObjectURL(url)
}
