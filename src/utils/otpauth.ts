/** Groups base32 secret for readability (e.g. ABCD EFGH ...). */
export function formatSetupKeyForDisplay(secret: string, groupSize = 4): string {
  const cleaned = secret.replace(/\s/g, '').toUpperCase()
  if (!cleaned) {
    return ''
  }
  return cleaned.match(new RegExp(`.{1,${groupSize}}`, 'g'))?.join(' ') ?? cleaned
}
