import { z } from 'zod'

/** Letters (incl. accents), spaces, apostrophes, hyphens, and periods. */
const PERSON_NAME_PATTERN = /^[\p{L}][\p{L}\s'.-]*$/u
/** Country codes or nationality names — letters, spaces, and hyphens only. */
const NATIONALITY_PATTERN = /^[\p{L}][\p{L}\s-]*$/u

export function isValidPersonFullName(value: string) {
  const trimmed = value.trim()
  return trimmed.length > 0 && PERSON_NAME_PATTERN.test(trimmed)
}

export function isValidNationality(value: string) {
  const trimmed = value.trim()
  return trimmed.length > 0 && NATIONALITY_PATTERN.test(trimmed)
}

export function getDateOfBirthError(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) {
    return 'Please enter a date of birth.'
  }
  const date = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T00:00:00Z` : trimmed,
  )
  if (Number.isNaN(date.getTime())) {
    return 'Enter a valid date of birth.'
  }
  const now = new Date()
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const dobUtc = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  if (dobUtc > todayUtc) {
    return 'Date of birth cannot be in the future.'
  }

  let age = now.getUTCFullYear() - date.getUTCFullYear()
  const monthDiff = now.getUTCMonth() - date.getUTCMonth()
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < date.getUTCDate())) {
    age -= 1
  }
  if (age < 18) {
    return 'Person must be at least 18 years old.'
  }
  if (age > 100) {
    return 'Person age cannot exceed 100 years.'
  }
  return null
}

export function isValidDateOfBirth(value: string) {
  return getDateOfBirthError(value) === null
}

export function getIdentityDocumentError(
  idType: string | undefined,
  idNumber: string,
): string | null {
  if (idType !== undefined && idType.trim().length === 0) {
    return 'Please select an ID type.'
  }
  if (idNumber.trim().length === 0) {
    return 'Please enter an ID number.'
  }
  return null
}

export function isAutomaticUbo(ownershipPercentage?: number | string | null, role?: string): boolean {
  if (role === 'ubo') return true
  const pct = Number(ownershipPercentage)
  return Number.isFinite(pct) && pct >= 25
}

export function getOwnershipError(
  existing: Array<{ ownershipPercentage?: number | null }>,
  candidateValue?: number | string | null,
): string | null {
  if (candidateValue === undefined || candidateValue === null || candidateValue === '') {
    return null
  }
  const pct = Number(candidateValue)
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
    return 'Ownership percentage must be between 0 and 100.'
  }
  const existingTotal = existing.reduce(
    (sum, p) => sum + (Number.isFinite(p.ownershipPercentage) ? Number(p.ownershipPercentage) : 0),
    0,
  )
  if (Math.round((existingTotal + pct) * 100) / 100 > 100) {
    const remaining = Math.max(0, Math.round((100 - existingTotal) * 100) / 100)
    return `Total ownership percentage cannot exceed 100% (currently ${existingTotal}%, remaining ${remaining}%).`
  }
  return null
}

export function normalizePersonNameKey(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function isDuplicatePerson(
  existing: Array<{ fullName: string; role?: string; idNumber?: string | null }>,
  candidate: { fullName: string; role: string; idNumber: string },
) {
  const nameKey = normalizePersonNameKey(candidate.fullName)
  const idKey = candidate.idNumber.trim().toLowerCase()

  return existing.some((person) => {
    const sameName = normalizePersonNameKey(person.fullName) === nameKey
    const sameRole =
      !person.role || person.role.toLowerCase() === candidate.role.toLowerCase()
    const sameId =
      idKey.length > 0 &&
      typeof person.idNumber === 'string' &&
      person.idNumber.trim().toLowerCase() === idKey

    return (sameName && sameRole) || sameId
  })
}

export const kycPersonFullNameSchema = z
  .string()
  .trim()
  .min(1, 'Please enter a full name.')
  .refine(isValidPersonFullName, 'Full name must contain letters only.')

export const kycPersonNationalitySchema = z
  .string()
  .trim()
  .min(1, 'Please enter a nationality.')
  .refine(isValidNationality, 'Nationality must contain letters only.')

export const kycPersonDateOfBirthSchema = z
  .string()
  .trim()
  .min(1, 'Please enter a date of birth.')
  .refine(isValidDateOfBirth, 'Date of birth must represent an age between 18 and 100 and not be in the future.')

export type PersonFormValidationInput = {
  fullName: string
  nationality: string
  dateOfBirth: string
  idType?: 'nid' | 'passport' | string
  idNumber: string
  address: string
  ownershipPercentage?: string | number
}

export type PersonFormFieldErrors = {
  fullName?: boolean
  nationality?: boolean
  dateOfBirth?: boolean
  idType?: boolean
  idNumber?: boolean
  address?: boolean
  ownershipPercentage?: boolean
}

export function getPersonFormFieldErrors(
  input: PersonFormValidationInput,
  existingPeople: Array<{ ownershipPercentage?: number | null }> = [],
): PersonFormFieldErrors {
  const hasIdTypeMissing =
    input.idType !== undefined && input.idType.trim().length === 0
  const hasIdNumberMissing = input.idNumber.trim().length === 0
  const ownershipError = getOwnershipError(existingPeople, input.ownershipPercentage)

  return {
    fullName: !isValidPersonFullName(input.fullName),
    nationality: !isValidNationality(input.nationality),
    dateOfBirth: !isValidDateOfBirth(input.dateOfBirth),
    idType: hasIdTypeMissing,
    idNumber: hasIdNumberMissing,
    address: input.address.trim().length === 0,
    ownershipPercentage: ownershipError !== null,
  }
}

export function getPersonFormErrorMessage(
  input: PersonFormValidationInput,
  fieldErrors: PersonFormFieldErrors,
  options?: {
    isDuplicate?: boolean
    existingPeople?: Array<{ ownershipPercentage?: number | null }>
  },
): string | null {
  if (options?.isDuplicate) {
    return 'This member has already been added.'
  }
  if (fieldErrors.dateOfBirth) {
    return getDateOfBirthError(input.dateOfBirth) ?? 'Invalid date of birth.'
  }
  if (fieldErrors.idType) {
    return 'Please select an ID type.'
  }
  if (fieldErrors.idNumber) {
    return getIdentityDocumentError(input.idType, input.idNumber)
  }
  if (fieldErrors.ownershipPercentage) {
    return getOwnershipError(options?.existingPeople ?? [], input.ownershipPercentage)
  }
  if (fieldErrors.fullName) {
    return input.fullName.trim().length === 0
      ? 'Please enter a full name.'
      : 'Full name must contain letters only.'
  }
  if (fieldErrors.nationality) {
    return input.nationality.trim().length === 0
      ? 'Please enter a nationality.'
      : 'Nationality must contain letters only.'
  }
  if (Object.values(fieldErrors).some(Boolean)) {
    return 'Please fill all required person fields correctly.'
  }
  return null
}
