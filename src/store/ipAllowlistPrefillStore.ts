import { create } from 'zustand'

/**
 * Hands a list of IPs from the API-keys tab to the IP allowlist form
 * ("Allow only these IPs", section I).
 *
 * The two live in different settings tabs, so the list is parked here and
 * consumed once by the allowlist form when it mounts.
 */
interface IpAllowlistPrefillState {
  ips: string[] | null
  setPrefill: (ips: string[]) => void
  consumePrefill: () => string[] | null
}

export const useIpAllowlistPrefillStore = create<IpAllowlistPrefillState>()(
  (set, get) => ({
    ips: null,
    setPrefill: (ips) => set({ ips }),
    consumePrefill: () => {
      const { ips } = get()
      if (ips) {
        set({ ips: null })
      }
      return ips
    },
  }),
)
