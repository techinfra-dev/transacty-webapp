import type {
  KycDocumentListItem,
  KycPersonListItem,
} from '../services/kycSchemas.ts'
import { isAutomaticUbo } from '../services/kycPersonValidation.ts'
import {
  getIdTypeOptionsForNationality,
  mapPersonIdTypeToApiValue,
  NATIONALITY_ID_TYPE_OPTIONS,
} from './nationalityIdTypes.ts'

export type DocumentCategory = 'business' | 'identity'

export interface DocumentTypeUiOption {
  label: string
  value: string
  apiValue: string
  category: DocumentCategory
}

export const BUSINESS_DOCUMENT_TYPE_OPTIONS: readonly DocumentTypeUiOption[] = [
  {
    label: 'Registration Certificate',
    value: 'registration_certificate',
    apiValue: 'registration_certificate',
    category: 'business',
  },
  {
    label: 'Business License',
    value: 'trade_license',
    apiValue: 'trade_license',
    category: 'business',
  },
]

export const BASE_DOCUMENT_TYPE_OPTIONS: readonly DocumentTypeUiOption[] =
  BUSINESS_DOCUMENT_TYPE_OPTIONS

export const KYB_BUSINESS_DOCUMENT_TYPES = new Set([
  'registration_certificate',
  'trade_license',
  'business_license',
  'articles_of_association',
  'tax_certificate',
  'bank_statement',
  'proof_of_address',
  'shareholder_register',
  'board_resolution',
])

const STATIC_DOCUMENT_LABELS: Record<string, string> = {
  registration_certificate: 'Registration Certificate',
  trade_license: 'Business License',
  business_license: 'Business License',
  nid: 'National ID',
  national_id: 'National ID',
  passport: 'Passport',
  drivers_license: "Driver's License",
  proof_of_address: 'Proof of Address',
  proof_of_identity: 'Proof of Identity',
  articles_of_association: 'Articles of Association',
  bank_statement: 'Bank Statement',
  tax_certificate: 'Tax Certificate',
  shareholder_register: 'Shareholder Register',
  board_resolution: 'Board Resolution',
}

export interface KycDocumentUiMeta {
  uiType: string
  label: string
  fileName?: string
}

const DOC_META_STORAGE_PREFIX = 'transcaty-kyc-doc-meta:'

export function readKycDocumentUiMeta(
  merchantId: string,
): Record<string, KycDocumentUiMeta> {
  if (typeof window === 'undefined' || !merchantId.trim()) {
    return {}
  }
  try {
    const raw = window.localStorage.getItem(`${DOC_META_STORAGE_PREFIX}${merchantId}`)
    if (!raw) {
      return {}
    }
    const parsed = JSON.parse(raw) as Record<string, KycDocumentUiMeta>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function writeKycDocumentUiMeta(
  merchantId: string,
  keys: string[],
  meta: KycDocumentUiMeta,
): Record<string, KycDocumentUiMeta> {
  const current = readKycDocumentUiMeta(merchantId)
  const next = { ...current }
  for (const key of keys) {
    if (key.trim()) {
      next[key] = meta
    }
  }
  if (typeof window !== 'undefined' && merchantId.trim()) {
    try {
      window.localStorage.setItem(
        `${DOC_META_STORAGE_PREFIX}${merchantId}`,
        JSON.stringify(next),
      )
    } catch {
      /* ignore quota / privacy mode errors */
    }
  }
  return next
}

export function removeKycDocumentUiMeta(
  merchantId: string,
  keys: string[],
): Record<string, KycDocumentUiMeta> {
  const current = readKycDocumentUiMeta(merchantId)
  const next = { ...current }
  for (const key of keys) {
    if (key.trim()) {
      delete next[key]
    }
  }
  if (typeof window !== 'undefined' && merchantId.trim()) {
    try {
      window.localStorage.setItem(
        `${DOC_META_STORAGE_PREFIX}${merchantId}`,
        JSON.stringify(next),
      )
    } catch {
      /* ignore */
    }
  }
  return next
}

function normalizeOptionLabelKey(label: string): string {
  return label.trim().toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ')
}

export function getIdentityDocumentOptionsForPersons(
  persons: readonly KycPersonListItem[],
): readonly DocumentTypeUiOption[] {
  const result: DocumentTypeUiOption[] = []
  const seenValues = new Set<string>()
  const seenLabels = new Set<string>()

  for (const person of persons) {
    if (!isRequiredIdentityPerson(person)) {
      continue
    }
    const nationalityOptions = getIdTypeOptionsForNationality(
      person.nationality ?? '',
    )
    for (const option of nationalityOptions) {
      const valueKey = option.value.trim().toLowerCase()
      const labelKey = normalizeOptionLabelKey(option.label)
      if (seenValues.has(valueKey) || seenLabels.has(labelKey)) {
        continue
      }
      seenValues.add(valueKey)
      seenLabels.add(labelKey)
      result.push({
        label: option.label,
        value: option.value,
        apiValue: option.apiValue,
        category: 'identity',
      })
    }
  }

  return result
}

export function getMergedDocumentTypeOptions(
  persons: readonly KycPersonListItem[],
): readonly DocumentTypeUiOption[] {
  const identityOptions = getIdentityDocumentOptionsForPersons(persons)
  return [...BUSINESS_DOCUMENT_TYPE_OPTIONS, ...identityOptions]
}

export function getDocumentTypeOptionsForPerson(
  person?: KycPersonListItem | null,
): readonly DocumentTypeUiOption[] {
  if (!person) {
    return BUSINESS_DOCUMENT_TYPE_OPTIONS
  }
  const nationalityOptions = getIdTypeOptionsForNationality(person.nationality ?? '')
  return nationalityOptions.map((option) => ({
    label: option.label,
    value: option.value,
    apiValue: option.apiValue,
    category: 'identity',
  }))
}

export function resolveDocumentApiType(
  uiValue: string,
  person?: KycPersonListItem | null,
  availableOptions?: readonly DocumentTypeUiOption[],
): string {
  const trimmed = uiValue.trim()
  const businessMatch = BUSINESS_DOCUMENT_TYPE_OPTIONS.find(
    (o) => o.value === trimmed,
  )
  if (businessMatch) {
    return businessMatch.apiValue
  }
  const mergedMatch = availableOptions?.find((o) => o.value === trimmed)
  if (mergedMatch) {
    return mergedMatch.apiValue
  }
  if (person) {
    return mapPersonIdTypeToApiValue(person.nationality ?? '', trimmed)
  }
  for (const options of Object.values(NATIONALITY_ID_TYPE_OPTIONS)) {
    const match = options.find((opt) => opt.value === trimmed)
    if (match) {
      return match.apiValue
    }
  }
  return trimmed.toLowerCase().includes('passport') ? 'passport' : 'nid'
}

export function formatDocumentTypeLabel(
  documentType: string,
  customLabel?: string | null,
): string {
  if (customLabel?.trim()) {
    return customLabel.trim()
  }
  const normalized = documentType.trim().toLowerCase()
  if (STATIC_DOCUMENT_LABELS[normalized]) {
    return STATIC_DOCUMENT_LABELS[normalized]
  }
  for (const options of Object.values(NATIONALITY_ID_TYPE_OPTIONS)) {
    const match = options.find((opt) => opt.value.toLowerCase() === normalized)
    if (match) {
      return match.label
    }
  }
  return documentType
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}

export function normalizeCanonicalDocumentType(documentType: string): string {
  const lower = documentType.trim().toLowerCase()
  if (lower === 'business_license') return 'trade_license'
  if (lower === 'national_id') return 'nid'
  return lower
}

export function isKybBusinessDocument(documentType: string): boolean {
  return KYB_BUSINESS_DOCUMENT_TYPES.has(
    normalizeCanonicalDocumentType(documentType),
  )
}

export function isRequiredIdentityPerson(person: KycPersonListItem): boolean {
  const role = person.role.trim().toLowerCase()
  return (
    role === 'director' ||
    role === 'ubo' ||
    isAutomaticUbo(person.ownershipPercentage, person.role)
  )
}

export function findDocumentUiMeta(
  document: KycDocumentListItem,
  metaMap: Record<string, KycDocumentUiMeta>,
): KycDocumentUiMeta | null {
  const keys = [
    document.id,
    document.fileReference,
    document.fileName,
    document.filename,
  ].filter((k): k is string => Boolean(k?.trim()))
  for (const key of keys) {
    if (metaMap[key]) {
      return metaMap[key]
    }
  }
  return null
}

export function findDuplicateDocument(params: {
  existingDocuments: KycDocumentListItem[]
  docMetaMap: Record<string, KycDocumentUiMeta>
  targetUiType: string
  targetApiType: string
  merchantPersonId?: string | null
}): KycDocumentListItem | null {
  const ownerId = params.merchantPersonId?.trim() ?? ''
  const targetUi = normalizeCanonicalDocumentType(params.targetUiType)
  const targetApi = normalizeCanonicalDocumentType(params.targetApiType)

  return (
    params.existingDocuments.find((doc) => {
      const docOwnerId = doc.merchantPersonId?.trim() ?? ''
      if (docOwnerId !== ownerId) {
        return false
      }

      const meta = findDocumentUiMeta(doc, params.docMetaMap)
      if (meta?.uiType) {
        return normalizeCanonicalDocumentType(meta.uiType) === targetUi
      }

      const docApi = normalizeCanonicalDocumentType(doc.documentType)
      return docApi === targetUi || docApi === targetApi
    }) ?? null
  )
}

export interface SupportingDocumentsCompleteness {
  hasBusinessKybDocument: boolean
  businessKybDocuments: KycDocumentListItem[]
  requiredPersons: KycPersonListItem[]
  missingIdentityPersons: KycPersonListItem[]
  personDocumentCounts: Record<string, number>
  isComplete: boolean
  blockingErrors: string[]
}

export function evaluateSupportingDocumentsCompleteness(params: {
  persons: KycPersonListItem[]
  documents: KycDocumentListItem[]
}): SupportingDocumentsCompleteness {
  const businessKybDocuments = params.documents.filter((doc) =>
    isKybBusinessDocument(doc.documentType),
  )
  const hasBusinessKybDocument = businessKybDocuments.length > 0

  const requiredPersons = params.persons.filter(isRequiredIdentityPerson)
  const personDocumentCounts: Record<string, number> = {}
  for (const person of params.persons) {
    personDocumentCounts[person.id] = 0
  }

  for (const doc of params.documents) {
    const pid = doc.merchantPersonId?.trim()
    if (pid && !isKybBusinessDocument(doc.documentType)) {
      personDocumentCounts[pid] = (personDocumentCounts[pid] ?? 0) + 1
    }
  }

  const missingIdentityPersons = requiredPersons.filter(
    (person) => (personDocumentCounts[person.id] ?? 0) === 0,
  )

  const blockingErrors: string[] = []
  if (!hasBusinessKybDocument) {
    blockingErrors.push(
      'At least one KYB document is required (Registration Certificate or Business License) to continue.',
    )
  }
  if (missingIdentityPersons.length > 0) {
    const names = missingIdentityPersons.map((p) => p.fullName).join(', ')
    blockingErrors.push(
      `Upload at least one identity document for each Director and UBO: ${names}.`,
    )
  }

  return {
    hasBusinessKybDocument,
    businessKybDocuments,
    requiredPersons,
    missingIdentityPersons,
    personDocumentCounts,
    isComplete: hasBusinessKybDocument && missingIdentityPersons.length === 0,
    blockingErrors,
  }
}
