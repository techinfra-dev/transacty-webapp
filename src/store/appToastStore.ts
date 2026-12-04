import { create } from 'zustand'

type AppToastVariant = 'error' | 'success' | 'info'

/**
 * App-level toast, for messages raised outside React — the axios interceptor
 * in particular, which has no component to render into.
 */
interface AppToastState {
  message: string | null
  variant: AppToastVariant
  showToast: (message: string, variant?: AppToastVariant) => void
  clearToast: () => void
}

export const useAppToastStore = create<AppToastState>()((set) => ({
  message: null,
  variant: 'error',
  showToast: (message, variant = 'error') => set({ message, variant }),
  clearToast: () => set({ message: null }),
}))
