import { useState } from 'react'
import { useIpAllowlistPrefillStore } from '../../../../store/ipAllowlistPrefillStore.ts'
import { Input } from '../../../../components/ui/Input.tsx'
import { LoadingSpinner } from '../../../../components/ui/LoadingSpinner.tsx'
import { Toast } from '../../../../components/ui/Toast.tsx'
import { ToggleSwitch } from '../../../../components/ui/ToggleSwitch.tsx'
import { DropdownSelect } from '../../../../components/ui/DropdownSelect.tsx'
import { usePortalRole } from '../../../../hooks/usePortalRole.ts'
import { useKycDialogStore } from '../../../../store/kycDialogStore.ts'
import { usePortalEnvironmentStore } from '../../../../store/portalEnvironmentStore.ts'
import {
  useApiIpRulesQuery,
  useUpdateApiIpRulesMutation,
} from '../../hooks/useApiIpRulesQuery.ts'
import { useProfileQuery } from '../../hooks/useProfileQuery.ts'
import type { ApiIpEnforceMode } from '../../services/apiIpRulesSchemas.ts'
import {
  API_IP_NOTES_MAX_LENGTH,
  dedupeCidrs,
  getCidrKindLabel,
  isDuplicateCidr,
  isValidIpv4OrCidr,
  normalizeCidrEntry,
} from '../../utils/apiIpRulesUtils.ts'
import { SettingsCard } from './SettingsCard.tsx'
import { SettingsKycGate } from './SettingsKycGate.tsx'
import {
  settingsFieldInputClass,
  settingsFieldLabelClass,
} from './settingsFieldUtils.ts'

const enforceModeOptions = [
  {
    value: 'strict',
    label: 'Strict — block requests from other IPs',
  },
  {
    value: 'log_only',
    label: 'Log only — allow but log non-allowlisted IPs',
  },
]

function LoadingButtonLabel({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-(--color-background)/40 border-t-(--color-background)" />
      {label}
    </span>
  )
}

export function WhitelistedIpSettingsContent() {
  const { isAdmin } = usePortalRole()
  const openKycDialog = useKycDialogStore((state) => state.openDialog)
  const portalEnvironment = usePortalEnvironmentStore((state) => state.environment)
  const profileQuery = useProfileQuery(true)
  const isKycVerified = profileQuery.data?.kycStatus === 'verified'
  const isKycPendingVerification =
    profileQuery.data?.kycStatus === 'pending' &&
    profileQuery.data?.businessProfile?.status === 'submitted'

  const rulesQuery = useApiIpRulesQuery(isKycVerified && isAdmin)
  const updateRulesMutation = useUpdateApiIpRulesMutation()

  type IpRulesDraft = {
    source: typeof rulesQuery.data
    enabled: boolean
    enforceMode: ApiIpEnforceMode
    cidrs: string[]
    notes: string
  }

  const [draft, setDraft] = useState<IpRulesDraft | null>(null)
  const [newCidr, setNewCidr] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)
  const [toast, setToast] = useState<{
    message: string
    variant: 'success' | 'error'
  } | null>(null)

  /**
   * Section I: "Allow only these IPs" hands a list over from the API-keys tab.
   * Derived rather than pushed into state by an effect, so the pending list
   * shows immediately without a second render pass.
   */
  const prefillIps = useIpAllowlistPrefillStore((state) => state.ips)
  const pendingPrefill =
    prefillIps && prefillIps.length > 0 ? [...new Set(prefillIps)] : null

  const activeDraft = draft && draft.source === rulesQuery.data ? draft : null
  const enabled = activeDraft
    ? activeDraft.enabled
    : pendingPrefill
      ? true
      : (rulesQuery.data?.enabled ?? false)
  const enforceMode = activeDraft
    ? activeDraft.enforceMode
    : (rulesQuery.data?.enforceMode ?? 'strict')
  const cidrs = activeDraft
    ? activeDraft.cidrs
    : (pendingPrefill ?? rulesQuery.data?.cidrs ?? [])
  const notes = activeDraft
    ? activeDraft.notes
    : (rulesQuery.data?.notes?.trim() ?? '')

  function updateDraft(
    updater: (
      current: Omit<IpRulesDraft, 'source'>,
    ) => Partial<Omit<IpRulesDraft, 'source'>>,
  ) {
    setDraft((prev) => {
      const currentDraft: Omit<IpRulesDraft, 'source'> =
        prev && prev.source === rulesQuery.data
          ? {
              enabled: prev.enabled,
              enforceMode: prev.enforceMode,
              cidrs: prev.cidrs,
              notes: prev.notes,
            }
          : {
              enabled,
              enforceMode,
              cidrs,
              notes,
            }
      return {
        ...currentDraft,
        ...updater(currentDraft),
        source: rulesQuery.data,
      }
    })
    // Now captured in the draft; stop deriving it.
    useIpAllowlistPrefillStore.getState().consumePrefill()
  }

  function handleAddCidr() {
    setValidationError(null)
    const normalized = normalizeCidrEntry(newCidr)
    if (!normalized) {
      return
    }
    if (!isValidIpv4OrCidr(normalized)) {
      setValidationError(
        'Enter a valid IPv4 address or CIDR (e.g. 203.0.113.10 or 203.0.113.0/24).',
      )
      return
    }
    if (isDuplicateCidr(cidrs, normalized)) {
      setValidationError(
        `This ${getCidrKindLabel(normalized)} is already on the allowlist.`,
      )
      return
    }
    updateDraft((current) => ({ cidrs: [...current.cidrs, normalized] }))
    setNewCidr('')
  }

  function handleRemoveCidr(entry: string) {
    setValidationError(null)
    updateDraft((current) => ({
      cidrs: current.cidrs.filter((value) => value !== entry),
    }))
  }

  function handleAddClientIp() {
    setValidationError(null)
    const clientIp = rulesQuery.data?.clientIp?.trim()
    if (!clientIp) {
      return
    }
    if (isDuplicateCidr(cidrs, clientIp)) {
      setValidationError('This IP address is already on the allowlist.')
      return
    }
    updateDraft((current) => ({ cidrs: [...current.cidrs, clientIp] }))
  }

  async function handleSave() {
    setValidationError(null)
    setToast(null)

    if (notes.length > API_IP_NOTES_MAX_LENGTH) {
      setValidationError(
        `Notes must be ${API_IP_NOTES_MAX_LENGTH} characters or fewer.`,
      )
      return
    }

    const normalizedCidrs = dedupeCidrs(cidrs)
    if (enabled && normalizedCidrs.length === 0) {
      setValidationError('Add at least one IP or CIDR before enabling the allowlist.')
      return
    }

    try {
      await updateRulesMutation.mutateAsync({
        enabled,
        enforceMode,
        cidrs: normalizedCidrs,
        notes: notes.trim() || undefined,
      })
      setToast({
        message: 'API IP allowlist saved successfully.',
        variant: 'success',
      })
    } catch (error) {
      setToast({
        message:
          error instanceof Error
            ? error.message
            : 'Unable to save API IP allowlist right now.',
        variant: 'error',
      })
    }
  }

  if (profileQuery.isPending) {
    return (
      <div className="settings-loading">
        <LoadingSpinner label="Loading profile…" />
      </div>
    )
  }

  if (profileQuery.isError || !profileQuery.data) {
    return <p className="settings-error">Unable to verify KYC status right now.</p>
  }

  if (!isAdmin) {
    return (
      <p className="settings-dev-alert">
        Admin role required to manage API IP allowlist rules.
      </p>
    )
  }

  return (
    <>
      <div className="settings-stack">
      {!isKycVerified ? (
        <SettingsKycGate
          title={
            isKycPendingVerification
              ? 'KYC pending verification'
              : 'KYC verification required'
          }
          description={
            isKycPendingVerification
              ? 'Your KYC has been submitted and is currently under review. API IP allowlist management will unlock after approval.'
              : 'Complete KYC verification to manage which IPs can call the merchant API (/v1/*).'
          }
          showCta={!isKycPendingVerification}
          onCta={openKycDialog}
        />
      ) : rulesQuery.isPending ? (
        <div className="settings-loading">
          <LoadingSpinner label="Loading IP allowlist…" />
        </div>
      ) : rulesQuery.isError || !rulesQuery.data ? (
        <p className="settings-dev-alert">
          {(rulesQuery.error as Error | undefined)?.message ??
            'Unable to load API IP allowlist right now.'}
        </p>
      ) : (
        <>
          <SettingsCard
            title="Your current IP"
            description="Use this address when testing HMAC API calls from your current network."
          >
            <div className="settings-ip-current-row">
              <code className="settings-ip-current-value">
                {rulesQuery.data.clientIp ?? 'Unavailable'}
              </code>
              <button
                type="button"
                className="settings-btn settings-btn--ghost"
                onClick={handleAddClientIp}
                disabled={!rulesQuery.data.clientIp || updateRulesMutation.isPending}
              >
                Add to allowlist
              </button>
            </div>
            <p className="settings-hint">
              Environment: {portalEnvironment === 'live' ? 'Live' : 'Test'}
            </p>
          </SettingsCard>

          <SettingsCard
            title="Merchant API allowlist"
            description="Controls which origin IPs can call /v1/* after HMAC authentication."
            footer={
              <div className="settings-dev-actions-row">
                <button
                  type="button"
                  className="settings-btn settings-btn--primary"
                  onClick={() => void handleSave()}
                  disabled={updateRulesMutation.isPending}
                  aria-busy={updateRulesMutation.isPending}
                >
                  {updateRulesMutation.isPending ? (
                    <LoadingButtonLabel label="Saving…" />
                  ) : (
                    'Save allowlist'
                  )}
                </button>
              </div>
            }
          >
            <div className="settings-ip-toggle-row">
              <div>
                <p className={settingsFieldLabelClass}>Enable allowlist</p>
                <p className="settings-hint">
                  When disabled, all IPs are allowed for merchant API requests.
                </p>
              </div>
              <ToggleSwitch
                checked={enabled}
                onCheckedChange={(checked) => updateDraft(() => ({ enabled: checked }))}
                ariaLabel="Enable API IP allowlist"
                disabled={updateRulesMutation.isPending}
              />
            </div>

            <label className="settings-field settings-field--full">
              <span className={settingsFieldLabelClass}>Enforcement mode</span>
              <DropdownSelect
                ariaLabel="Select enforcement mode"
                options={enforceModeOptions}
                value={enforceMode}
                onChange={(value) =>
                  updateDraft(() => ({
                    enforceMode: value as ApiIpEnforceMode,
                  }))
                }
                className="mt-1.5 w-full max-w-md"
                disabled={updateRulesMutation.isPending}
              />
            </label>

            <div className="settings-field settings-field--full">
              <span className={settingsFieldLabelClass}>Allowed IPs and CIDRs</span>
              {cidrs.length > 0 ? (
                <ul className="settings-ip-chip-list">
                  {cidrs.map((entry) => (
                    <li key={entry} className="settings-ip-chip">
                      <code>{entry}</code>
                      <button
                        type="button"
                        className="settings-ip-chip-remove"
                        aria-label={`Remove ${entry}`}
                        onClick={() => handleRemoveCidr(entry)}
                        disabled={updateRulesMutation.isPending}
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="settings-hint">No addresses added yet.</p>
              )}

              <div className="settings-ip-add-row">
                <Input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="203.0.113.10 or 203.0.113.0/24"
                  value={newCidr}
                  onChange={(event) => {
                    setNewCidr(event.target.value)
                    if (validationError) {
                      setValidationError(null)
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      handleAddCidr()
                    }
                  }}
                  disabled={updateRulesMutation.isPending}
                  className={settingsFieldInputClass}
                />
                <button
                  type="button"
                  className="settings-btn settings-btn--ghost"
                  onClick={handleAddCidr}
                  disabled={updateRulesMutation.isPending || !newCidr.trim()}
                >
                  Add
                </button>
              </div>
            </div>

            <label className="settings-field settings-field--full">
              <span className={settingsFieldLabelClass}>Notes (optional)</span>
              <Input
                type="text"
                placeholder="Office + VPN"
                value={notes}
                maxLength={API_IP_NOTES_MAX_LENGTH}
                onChange={(event) => {
                  const nextNotes = event.target.value.slice(0, API_IP_NOTES_MAX_LENGTH)
                  updateDraft(() => ({ notes: nextNotes }))
                  if (validationError?.includes('Notes')) {
                    setValidationError(null)
                  }
                }}
                disabled={updateRulesMutation.isPending}
                className={settingsFieldInputClass}
                aria-describedby="api-ip-notes-count"
              />
              <p
                id="api-ip-notes-count"
                className={`settings-hint mt-1 ${
                  notes.length >= API_IP_NOTES_MAX_LENGTH
                    ? 'settings-hint--warn'
                    : ''
                }`}
              >
                {notes.length}/{API_IP_NOTES_MAX_LENGTH} characters
              </p>
            </label>

            {validationError ? (
              <p className="settings-error settings-error--inline">{validationError}</p>
            ) : null}

            <p className="settings-hint">
              Changes take effect within about 30 seconds. In strict mode, requests from
              non-allowlisted IPs receive{' '}
              <code className="settings-inline-code">403 ip_not_allowed</code>.
            </p>
          </SettingsCard>
        </>
      )}
      </div>

      {toast ? (
        <Toast
          message={toast.message}
          variant={toast.variant}
          onClose={() => setToast(null)}
        />
      ) : null}
    </>
  )
}
