import { z } from 'zod'

export const API_KEY_SCOPE_OPTIONS = [
  { value: 'payins:write', label: 'Payins · write' },
  { value: 'payouts:write', label: 'Payouts · write' },
  { value: 'webhooks:read', label: 'Webhooks · read' },
  { value: 'payin:create', label: 'Payin · create' },
  { value: 'payout:create', label: 'Payout · create' },
  { value: 'balance:read', label: 'Balance · read' },
  { value: 'wallets:create', label: 'Wallets · create' },
  { value: 'wallets:read', label: 'Wallets · read' },
  { value: 'transfer:create', label: 'Transfer · create' },
  { value: 'internal_transfer:create', label: 'Internal transfer · create' },
  { value: 'tylt:internal_transfer', label: 'Internal transfer (partner)' },
  { value: '*', label: 'All scopes (*)' },
] as const

export const apiKeyScopeSchema = z.string().min(1)

export const apiKeyItemSchema = z.object({
  id: z.string().min(1),
  keyMasked: z.string().min(1),
  environment: z.string().min(1),
  scopes: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]),
  status: z.string().min(1),
  createdAt: z.string().min(1),
  /** Section I. Both null when the key has never been used. */
  lastUsedAt: z.string().nullable().optional(),
  lastUsedIp: z.string().nullable().optional(),
})

/** Section I: IPs a key has been used from, newest first. */
export const apiKeyIpSchema = z.object({
  ip: z.string().min(1),
  firstSeenAt: z.string().nullable().optional(),
  lastSeenAt: z.string().nullable().optional(),
  requestCount: z.number().optional(),
})

export const apiKeyIpsResponseSchema = z.object({
  items: z.array(apiKeyIpSchema).default([]),
})

export const apiKeysResponseSchema = z.object({
  items: z.array(apiKeyItemSchema),
})

export const apiKeyEnvironmentSchema = z.enum(['test', 'live'])

export const createApiKeyPayloadSchema = z.object({
  environment: apiKeyEnvironmentSchema,
  scopes: z.array(apiKeyScopeSchema).optional(),
})

export const createApiKeyResponseSchema = z.object({
  id: z.string().min(1),
  apiKey: z.string().min(1),
  secret: z.string().min(1),
  environment: apiKeyEnvironmentSchema,
  scopes: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]),
  message: z.string().min(1),
})

export const revokeApiKeyResponseSchema = z.object({
  ok: z.boolean(),
})

export type ApiKeyScope = z.infer<typeof apiKeyScopeSchema>
export type ApiKeyItem = z.infer<typeof apiKeyItemSchema>
export type ApiKeyIp = z.infer<typeof apiKeyIpSchema>
export type ApiKeyIpsResponse = z.infer<typeof apiKeyIpsResponseSchema>
export type ApiKeysResponse = z.infer<typeof apiKeysResponseSchema>
export type ApiKeyEnvironment = z.infer<typeof apiKeyEnvironmentSchema>
export type CreateApiKeyPayload = z.infer<typeof createApiKeyPayloadSchema>
export type CreateApiKeyResponse = z.infer<typeof createApiKeyResponseSchema>
export type RevokeApiKeyResponse = z.infer<typeof revokeApiKeyResponseSchema>

export function normalizeApiKeyScopes(
  scopes: string | string[],
): string[] {
  if (Array.isArray(scopes)) {
    return scopes.map((scope) => scope.trim()).filter(Boolean)
  }
  return scopes
    .split(',')
    .map((scope) => scope.trim())
    .filter(Boolean)
}
