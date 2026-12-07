export const RECONCILIATION_MAX_RANGE_DAYS = 93

/** Convert YYYY-MM-DD (date input) to ISO datetime for the reconciliation API. */
export function toReconciliationApiFromParam(dateOnly: string) {
  return `${dateOnly}T00:00:00.000Z`
}

/** Inclusive end-of-day for the selected calendar date (UTC). */
export function toReconciliationApiToParam(dateOnly: string) {
  return `${dateOnly}T23:59:59.999Z`
}

function parseUtcDateOnly(dateOnly: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOnly)
  if (!match) {
    return null
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const ms = Date.UTC(year, month - 1, day)
  const check = new Date(ms)
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null
  }
  return ms
}

export function getInclusiveDateRangeDayCount(from: string, to: string) {
  if (!from || !to) {
    return null
  }

  const fromMs = parseUtcDateOnly(from)
  const toMs = parseUtcDateOnly(to)

  if (fromMs === null || toMs === null) {
    return null
  }

  if (fromMs > toMs) {
    return null
  }

  const diffMs = toMs - fromMs
  return Math.floor(diffMs / 86_400_000) + 1
}

export function validateReconciliationDateRange(from: string, to: string) {
  if (!from || !to) {
    return {
      isValid: false,
      errorMessage: 'Choose both start and end dates.',
    }
  }

  if (from > to) {
    return {
      isValid: false,
      errorMessage: 'Start date must be on or before end date.',
    }
  }

  const dayCount = getInclusiveDateRangeDayCount(from, to)

  if (dayCount === null) {
    return {
      isValid: false,
      errorMessage: 'Choose valid dates.',
    }
  }

  if (dayCount > RECONCILIATION_MAX_RANGE_DAYS) {
    return {
      isValid: false,
      errorMessage: `Maximum date range is ${RECONCILIATION_MAX_RANGE_DAYS} days.`,
    }
  }

  return {
    isValid: true,
    errorMessage: null,
  }
}
