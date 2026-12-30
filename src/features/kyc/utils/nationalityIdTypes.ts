export type PersonIdApiType = 'nid' | 'passport'

export interface NationalityIdTypeOption {
  label: string
  value: string
  apiValue: PersonIdApiType
}

const DEFAULT_ID_TYPE_OPTIONS: readonly NationalityIdTypeOption[] = [
  { label: 'Passport', value: 'passport', apiValue: 'passport' },
  { label: 'National ID', value: 'national_id', apiValue: 'nid' },
]

/**
 * Nationality-specific identity document options for the Directors and
 * Beneficial Owners form. Each option retains a distinct UI value while
 * mapping to the backend person payload enum (`nid` | `passport`).
 */
export const NATIONALITY_ID_TYPE_OPTIONS: Record<
  string,
  readonly NationalityIdTypeOption[]
> = {
  BD: [
    { label: 'Passport', value: 'passport', apiValue: 'passport' },
    { label: 'National ID (NID)', value: 'national_id_nid', apiValue: 'nid' },
    { label: 'Driving License', value: 'driving_license', apiValue: 'nid' },
  ],
  NG: [
    { label: 'Passport', value: 'passport', apiValue: 'passport' },
    {
      label: 'National Identification Number (NIN)',
      value: 'nin',
      apiValue: 'nid',
    },
    { label: 'Voter’s Card', value: 'voters_card', apiValue: 'nid' },
    { label: 'Driving License', value: 'driving_license', apiValue: 'nid' },
  ],
  US: [
    { label: 'US Passport', value: 'us_passport', apiValue: 'passport' },
    { label: 'State ID', value: 'state_id', apiValue: 'nid' },
    { label: 'Driver’s License', value: 'drivers_license', apiValue: 'nid' },
  ],
  GB: [
    { label: 'UK Passport', value: 'uk_passport', apiValue: 'passport' },
    { label: 'Driver’s License', value: 'drivers_license', apiValue: 'nid' },
    { label: 'Proof of Age Card', value: 'proof_of_age_card', apiValue: 'nid' },
  ],
  IN: [
    { label: 'Passport', value: 'passport', apiValue: 'passport' },
    { label: 'PAN Card', value: 'pan_card', apiValue: 'nid' },
    { label: 'Aadhaar Card', value: 'aadhaar_card', apiValue: 'nid' },
    { label: 'Voter ID', value: 'voter_id', apiValue: 'nid' },
    { label: 'Driving License', value: 'driving_license', apiValue: 'nid' },
  ],
  PK: [
    { label: 'Passport', value: 'passport', apiValue: 'passport' },
    { label: 'CNIC', value: 'cnic', apiValue: 'nid' },
    { label: 'NICOP', value: 'nicop', apiValue: 'nid' },
    { label: 'Driving License', value: 'driving_license', apiValue: 'nid' },
  ],
  CA: [
    {
      label: 'Canadian Passport',
      value: 'canadian_passport',
      apiValue: 'passport',
    },
    {
      label: 'Provincial/Territorial Photo ID',
      value: 'provincial_territorial_photo_id',
      apiValue: 'nid',
    },
    { label: 'Driver’s License', value: 'drivers_license', apiValue: 'nid' },
  ],
  AE: [
    { label: 'UAE Passport', value: 'uae_passport', apiValue: 'passport' },
    { label: 'Emirates ID', value: 'emirates_id', apiValue: 'nid' },
  ],
  SA: [
    { label: 'Saudi Passport', value: 'saudi_passport', apiValue: 'passport' },
    { label: 'National ID', value: 'national_id', apiValue: 'nid' },
    { label: 'Iqama', value: 'iqama', apiValue: 'nid' },
  ],
  ZA: [
    {
      label: 'South African Passport',
      value: 'south_african_passport',
      apiValue: 'passport',
    },
    { label: 'Smart ID Card', value: 'smart_id_card', apiValue: 'nid' },
    { label: 'Green ID Book', value: 'green_id_book', apiValue: 'nid' },
    { label: 'Driver’s License', value: 'drivers_license', apiValue: 'nid' },
  ],
  KE: [
    {
      label: 'Kenyan Passport',
      value: 'kenyan_passport',
      apiValue: 'passport',
    },
    { label: 'National ID', value: 'national_id', apiValue: 'nid' },
    { label: 'Alien ID', value: 'alien_id', apiValue: 'nid' },
  ],
  GH: [
    {
      label: 'Ghanaian Passport',
      value: 'ghanaian_passport',
      apiValue: 'passport',
    },
    { label: 'Ghana Card', value: 'ghana_card', apiValue: 'nid' },
    { label: 'Driver’s License', value: 'drivers_license', apiValue: 'nid' },
  ],
}

export function getIdTypeOptionsForNationality(
  nationality: string,
): readonly NationalityIdTypeOption[] {
  const code = nationality.trim().toUpperCase()
  return NATIONALITY_ID_TYPE_OPTIONS[code] ?? DEFAULT_ID_TYPE_OPTIONS
}

export function mapPersonIdTypeToApiValue(
  nationality: string,
  idTypeValue: string,
): PersonIdApiType {
  const normalized = idTypeValue.trim()
  const match = getIdTypeOptionsForNationality(nationality).find(
    (option) => option.value === normalized,
  )
  if (match) {
    return match.apiValue
  }
  return normalized.toLowerCase().includes('passport') ? 'passport' : 'nid'
}
