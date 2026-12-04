import { create } from 'zustand'

/**
 * Carries a one-shot message across the redirect to /login.
 *
 * A toast rendered in the dashboard shell unmounts the moment we navigate, so
 * anything the user needs to read *after* being signed out has to live outside
 * the unmounting tree.
 *
 * Reading and clearing are separate on purpose: the login page reads it while
 * initialising state (which React may run twice in development) and clears it
 * once, in an effect, so the message is never swallowed by a double render.
 */
interface AuthNoticeState {
  notice: string | null
  setNotice: (message: string) => void
  clearNotice: () => void
}

export const useAuthNoticeStore = create<AuthNoticeState>()((set) => ({
  notice: null,
  setNotice: (message) => set({ notice: message }),
  clearNotice: () => set({ notice: null }),
}))
