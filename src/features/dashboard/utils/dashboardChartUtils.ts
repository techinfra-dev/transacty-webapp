import type { TransactionItem } from '../services/transactionsSchemas.ts'
import {
  addDaysToDateKey,
  formatDateKey,
  getMerchantToday,
  toMerchantDateKey,
} from '../../../utils/merchantDateFormat.ts'

export type ChartPeriod = 7 | 30

export type ChartDayBucket = {
  key: string
  label: string
  success: number
  failed: number
}

/**
 * Calendar day key (YYYY-MM-DD) in the merchant's time zone, so a transaction
 * lands on the same day for everyone on the team.
 */
export function toLocalDateKey(date: Date) {
  return toMerchantDateKey(date)
}

/** Daily successful vs failed transaction counts for the selected period. */
export function buildTransactionActivityBuckets(
  items: TransactionItem[],
  period: ChartPeriod,
): ChartDayBucket[] {
  const today = getMerchantToday()
  const days: ChartDayBucket[] = []

  for (let offset = period - 1; offset >= 0; offset -= 1) {
    const key = addDaysToDateKey(today, -offset)
    days.push({
      key,
      label: formatDateKey(key),
      success: 0,
      failed: 0,
    })
  }

  const bucketMap = new Map(days.map((day) => [day.key, day]))

  for (const item of items) {
    const created = new Date(item.createdAt)
    if (Number.isNaN(created.getTime())) continue

    const key = toLocalDateKey(created)
    const bucket = bucketMap.get(key)
    if (!bucket) continue

    if (item.status === 'success') {
      bucket.success += 1
    } else if (item.status === 'failed') {
      bucket.failed += 1
    }
  }

  return days
}

export function sumBucketCounts(buckets: ChartDayBucket[]) {
  return buckets.reduce(
    (acc, bucket) => ({
      success: acc.success + bucket.success,
      failed: acc.failed + bucket.failed,
    }),
    { success: 0, failed: 0 },
  )
}

export function chartPeakCount(buckets: ChartDayBucket[]) {
  return Math.max(...buckets.map((b) => Math.max(b.success, b.failed)), 1)
}

export function formatChartCount(value: number) {
  return value.toLocaleString('en-US', { maximumFractionDigits: 0 })
}

/** Show fewer x-axis labels on 30D to prevent overlap. */
export function shouldShowDayLabel(
  period: ChartPeriod,
  index: number,
  total: number,
) {
  if (period === 7) return true
  if (index === 0 || index === total - 1) return true
  return index % 5 === 0
}
