/**
 * Strips internal payment-provider names from upstream error strings or fallback
 * labels before they reach merchant-facing UI.
 */
export function stripInternalProviderNames(rawMessage: string): string {
  const trimmed = rawMessage.trim()
  if (!trimmed) {
    return ''
  }

  return trimmed
    .replace(/payok account inquiry failed[:\s-]*/gi, '')
    .replace(/\bnuvion\s+entity\b/gi, 'business entity')
    .replace(/\b(?:tekko|tylt|nuvion|payok)\b(?:\s*[·:-]\s*|\s*)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}
