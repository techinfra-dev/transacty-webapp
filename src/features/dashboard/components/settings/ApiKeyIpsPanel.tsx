import { LoadingSpinner } from '../../../../components/ui/LoadingSpinner.tsx'
import { useApiKeyIpsQuery } from '../../hooks/useApiKeysQuery.ts'

interface ApiKeyIpsPanelProps {
  keyId: string
  /** Pre-fills the IP allowlist form with these IPs. */
  onAllowOnlyTheseIps: (ips: string[]) => void
  canEditIpRules: boolean
}

function formatSeen(value: string | null | undefined) {
  if (!value) {
    return '—'
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** Section I: "Where this key is used". */
export function ApiKeyIpsPanel({
  keyId,
  onAllowOnlyTheseIps,
  canEditIpRules,
}: ApiKeyIpsPanelProps) {
  const ipsQuery = useApiKeyIpsQuery(keyId)
  const items = ipsQuery.data?.items ?? []

  if (ipsQuery.isPending) {
    return (
      <div className="settings-loading">
        <LoadingSpinner label="Loading IP activity…" />
      </div>
    )
  }

  if (ipsQuery.isError) {
    return (
      <p className="settings-error settings-error--inline">
        {ipsQuery.error.message}
      </p>
    )
  }

  if (items.length === 0) {
    return (
      <p className="settings-dev-empty">
        This key has not been used from any IP yet.
      </p>
    )
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {items.map((item) => (
          <li
            key={item.ip}
            className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-(--dash-border) bg-(--dash-surface-2) px-3 py-2"
          >
            <span className="[font-family:ui-monospace,monospace] text-xs text-(--dash-fg)">
              {item.ip}
            </span>
            <span className="[font-family:var(--font-body)] text-xs text-(--dash-fg-muted)">
              {item.requestCount !== undefined
                ? `${item.requestCount.toLocaleString('en-US')} requests · `
                : ''}
              last seen {formatSeen(item.lastSeenAt)}
            </span>
          </li>
        ))}
      </ul>

      {canEditIpRules ? (
        <button
          type="button"
          className="settings-btn settings-btn--primary"
          onClick={() => onAllowOnlyTheseIps(items.map((item) => item.ip))}
        >
          Allow only these IPs
        </button>
      ) : null}
    </div>
  )
}
