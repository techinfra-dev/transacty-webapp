import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '../../../components/ui/Button.tsx'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { DropdownSelect } from '../../../components/ui/DropdownSelect.tsx'
import { FileUploadDropzone } from '../../../components/ui/FileUploadDropzone.tsx'
import { Input } from '../../../components/ui/Input.tsx'
import {
  getResumeStep,
  useKycFlowStore,
  type KycWizardStep,
} from '../../../store/kycFlowStore.ts'
import {
  useAddKycDocumentMutation,
  useAddKycPersonMutation,
  useCreateKycDocumentUploadUrlMutation,
  useDeleteKycDocumentMutation,
  useSubmitKycMutation,
  useUpsertKycBusinessMutation,
} from '../hooks/useKycMutations.ts'
import { useProfileQuery } from '../../dashboard/hooks/useProfileQuery.ts'
import { useIpCountryCodeQuery } from '../hooks/useIpCountryCodeQuery.ts'
import {
  useKycDocumentsQuery,
  useKycPersonsQuery,
  useKycBusinessQuery,
} from '../hooks/useKycQueries.ts'
import { uploadDocumentToSignedUrl } from '../services/kycService.ts'
import type {
  KycDocumentListItem,
  KycPersonListItem,
} from '../services/kycSchemas.ts'
import { DOCUMENT_UPLOAD_POLICY, validateUpload } from '../../../utils/fileUploadPolicy.ts'
import {
  getPersonFormErrorMessage,
  getPersonFormFieldErrors,
  isAutomaticUbo,
  isDuplicatePerson,
} from '../services/kycPersonValidation.ts'
import {
  emptyKycBusinessForm,
  pickRichestBusinessSource,
  readKycBusinessDraft,
  splitContactPhone,
  writeKycBusinessDraft,
} from '../utils/kycBusinessFormUtils.ts'
import { formatKycPersonStatusLabel } from '../utils/kycPersonStatus.ts'
import {
  getIdTypeOptionsForNationality,
  mapPersonIdTypeToApiValue,
} from '../utils/nationalityIdTypes.ts'
import {
  evaluateSupportingDocumentsCompleteness,
  findDocumentUiMeta,
  findDuplicateDocument,
  formatDocumentTypeLabel,
  getMergedDocumentTypeOptions,
  isKybBusinessDocument,
  readKycDocumentUiMeta,
  removeKycDocumentUiMeta,
  resolveDocumentApiType,
  writeKycDocumentUiMeta,
  type KycDocumentUiMeta,
} from '../utils/kycDocumentsValidation.ts'
import {
  KybIconArrowRight,
  KybIconBuilding,
  KybIconCheck,
  KybIconDocument,
  KybIconGlobe,
  KybIconInfo,
  KybIconPeople,
  KybIconPhone,
  KybIconShield,
} from './kycWizardIcons.tsx'

interface KycActivationModalProps {
  isOpen: boolean
  merchantId: string
  onClose: () => void
  kycStatus?: 'pending' | 'verified' | 'rejected'
  businessProfileStatus?: string
}

const stepOrder: KycWizardStep[] = ['business', 'persons', 'documents', 'submit']

const stepMeta: Array<{
  id: KycWizardStep
  label: string
  estimate: string
  Icon: ComponentType<{ className?: string }>
}> = [
  { id: 'business', label: 'Business', estimate: '~4 min', Icon: KybIconBuilding },
  { id: 'persons', label: 'Directors', estimate: '~5 min', Icon: KybIconPeople },
  { id: 'documents', label: 'Documents', estimate: '~3 min', Icon: KybIconDocument },
  { id: 'submit', label: 'Review', estimate: '~1 min', Icon: KybIconCheck },
]

const businessTypeOptions = [
  { label: 'Private Limited', value: 'private_limited' },
  { label: 'Sole Proprietorship', value: 'sole_proprietorship' },
  { label: 'Partnership', value: 'partnership' },
]

const personRoleOptions = [
  { label: 'Director', value: 'director' },
  { label: 'UBO', value: 'ubo' },
  { label: 'Authorized Signatory', value: 'authorized_signatory' },
]

const phoneCodeOptions = [
  { label: 'Bangladesh (+880)', value: '+880', countryCode: 'BD' },
  { label: 'Nigeria (+234)', value: '+234', countryCode: 'NG' },
  { label: 'United States (+1)', value: '+1', countryCode: 'US' },
  { label: 'United Kingdom (+44)', value: '+44', countryCode: 'GB' },
  { label: 'India (+91)', value: '+91', countryCode: 'IN' },
  { label: 'Pakistan (+92)', value: '+92', countryCode: 'PK' },
  { label: 'Canada (+1)', value: '+1', countryCode: 'CA' },
  { label: 'United Arab Emirates (+971)', value: '+971', countryCode: 'AE' },
  { label: 'Saudi Arabia (+966)', value: '+966', countryCode: 'SA' },
  { label: 'South Africa (+27)', value: '+27', countryCode: 'ZA' },
  { label: 'Kenya (+254)', value: '+254', countryCode: 'KE' },
  { label: 'Ghana (+233)', value: '+233', countryCode: 'GH' },
]

const phoneCodeDropdownOptions = phoneCodeOptions.map((option) => ({
  label: option.label,
  value: option.value,
}))

const nationalityOptions = phoneCodeOptions.map((option) => ({
  label: option.label.replace(/\s\(\+\d+\)$/, ''),
  value: option.countryCode,
}))

function getDialCodeForCountry(countryCode: string) {
  return phoneCodeOptions.find((option) => option.countryCode === countryCode)?.value
}

function toIsoDate(dateValue: string) {
  if (!dateValue) {
    return undefined
  }
  const iso = new Date(dateValue).toISOString()
  return Number.isNaN(new Date(iso).getTime()) ? undefined : iso
}

function getStepLabel(step: KycWizardStep) {
  if (step === 'business') {
    return 'Business'
  }
  if (step === 'persons') {
    return 'Directors'
  }
  if (step === 'documents') {
    return 'Documents'
  }
  return 'Review'
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function toTitleCaseFromSnake(value: string) {
  return value
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}

const documentListGrid =
  'minmax(0,1.25fr) minmax(0,1fr) minmax(0,0.65fr) minmax(0,0.75fr) auto'

function formatDocumentSubmittedDate(value?: string | null) {
  if (!value?.trim()) {
    return '-'
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function resolveDocumentPreviewKind(
  fileName?: string | null,
  url?: string | null,
): 'image' | 'pdf' | 'other' {
  const value = `${fileName ?? ''} ${url ?? ''}`.toLowerCase()
  if (/\.(png|jpe?g|webp|gif)(\?|#|$)/.test(value)) {
    return 'image'
  }
  if (/\.pdf(\?|#|$)/.test(value)) {
    return 'pdf'
  }
  return 'other'
}

function isPreviewableDocumentUrl(url: string) {
  return url.startsWith('blob:') || url.startsWith('https://')
}

type DocumentViewerState = {
  url: string
  title: string
  kind: 'image' | 'pdf' | 'other'
}

const requiredInputErrorClassName =
  'border-rose-400 focus:border-rose-500 focus:ring-rose-300/40'

function LoadingButtonLabel({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-(--color-background)/40 border-t-(--color-background)" />
      {label}
    </span>
  )
}

function PrimaryCtaLabel({
  label,
  showArrow,
}: {
  label: string
  showArrow?: boolean
}) {
  return (
    <span className="inline-flex items-center gap-2">
      {label}
      {showArrow ? <KybIconArrowRight className="h-4 w-4" /> : null}
    </span>
  )
}

export function KycActivationModal({
  isOpen,
  merchantId,
  onClose,
  kycStatus,
  businessProfileStatus,
}: KycActivationModalProps) {
  const merchantProgress = useKycFlowStore(
    (state) => state.progressByMerchant[merchantId],
  )
  const markStepSuccessful = useKycFlowStore((state) => state.markStepSuccessful)
  const markSubmitted = useKycFlowStore((state) => state.markSubmitted)
  const resetMerchantProgress = useKycFlowStore(
    (state) => state.resetMerchantProgress,
  )

  const [activeStep, setActiveStep] = useState<KycWizardStep>('business')
  const [businessError, setBusinessError] = useState<string | null>(null)
  const [personError, setPersonError] = useState<string | null>(null)
  const [documentError, setDocumentError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [businessFieldErrors, setBusinessFieldErrors] = useState<{
    legalName?: boolean
    registeredAddress?: boolean
    contactPhone?: boolean
    contactEmail?: boolean
  }>({})
  const [personFieldErrors, setPersonFieldErrors] = useState<{
    fullName?: boolean
    nationality?: boolean
    dateOfBirth?: boolean
    idType?: boolean
    idNumber?: boolean
    address?: boolean
  }>({})
  const [documentFieldErrors, setDocumentFieldErrors] = useState<{
    selectedFile?: boolean
  }>({})
  const [selectedPhoneCode, setSelectedPhoneCode] = useState('+880')
  const [selectedDocumentFile, setSelectedDocumentFile] = useState<File | null>(null)
  const [isUploadingDocument, setIsUploadingDocument] = useState(false)
  const [docMetaState, setDocMetaState] = useState<{
    merchantId: string
    map: Record<string, KycDocumentUiMeta>
  }>(() => ({
    merchantId,
    map: readKycDocumentUiMeta(merchantId),
  }))
  const docMetaMap =
    docMetaState.merchantId === merchantId
      ? docMetaState.map
      : readKycDocumentUiMeta(merchantId)
  const [pendingDuplicateDoc, setPendingDuplicateDoc] = useState<{
    existingDocument: KycDocumentListItem
    documentLabel: string
    personLabel: string | null
    file: File
    documentTypeValue: string
    documentTypeApiValue: string
    documentNumber: string
    merchantPersonId: string
  } | null>(null)
  const [documentPreviews, setDocumentPreviews] = useState<
    Record<string, { url: string; fileName: string }>
  >({})
  const documentPreviewsRef = useRef(documentPreviews)
  documentPreviewsRef.current = documentPreviews
  const pendingDocumentPreviewRef = useRef<{
    url: string
    fileName: string
  } | null>(null)
  const knownDocumentIdsRef = useRef<Set<string>>(new Set())
  const [documentViewer, setDocumentViewer] = useState<DocumentViewerState | null>(
    null,
  )

  const [businessForm, setBusinessForm] = useState(emptyKycBusinessForm)
  const [hasHydratedBusiness, setHasHydratedBusiness] = useState(false)

  const [personForm, setPersonForm] = useState({
    role: 'director',
    fullName: '',
    nationality: 'BD',
    dateOfBirth: '',
    idType: '',
    idNumber: '',
    address: '',
    ownershipPercentage: '',
  })

  const personIdTypeOptions = useMemo(
    () => [
      { label: 'Select ID type', value: '' },
      ...getIdTypeOptionsForNationality(personForm.nationality).map(
        ({ label, value }) => ({ label, value }),
      ),
    ],
    [personForm.nationality],
  )

  const [documentForm, setDocumentForm] = useState({
    documentType: 'registration_certificate',
    documentNumber: '',
    merchantPersonId: '',
  })

  const businessMutation = useUpsertKycBusinessMutation()
  const addPersonMutation = useAddKycPersonMutation()
  const addDocumentMutation = useAddKycDocumentMutation()
  const createDocumentUploadUrlMutation = useCreateKycDocumentUploadUrlMutation()
  const deleteDocumentMutation = useDeleteKycDocumentMutation()
  const submitKycMutation = useSubmitKycMutation()
  const [deletingDocumentId, setDeletingDocumentId] = useState<string | null>(null)
  const profileQuery = useProfileQuery(isOpen)
  const resolvedKycStatus = kycStatus ?? profileQuery.data?.kycStatus
  const resolvedBusinessProfileStatus =
    businessProfileStatus ?? profileQuery.data?.businessProfile?.status
  const isKycOrKybRejected =
    resolvedKycStatus === 'rejected' || resolvedBusinessProfileStatus === 'rejected'
  const personsQuery = useKycPersonsQuery(isOpen)
  const documentsQuery = useKycDocumentsQuery(isOpen)
  const businessQuery = useKycBusinessQuery(isOpen)
  const ipCountryCodeQuery = useIpCountryCodeQuery(isOpen)

  useEffect(() => {
    if (!isOpen) {
      setHasHydratedBusiness(false)
      return
    }
    if (isKycOrKybRejected) {
      resetMerchantProgress(merchantId)
      setActiveStep('business')
      return
    }
    setActiveStep(getResumeStep(merchantProgress))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only resume step when modal opens
  }, [isOpen, merchantId])

  useEffect(() => {
    if (isOpen) {
      return
    }
    setDocumentPreviews((previews) => {
      const seen = new Set<string>()
      for (const preview of Object.values(previews)) {
        if (!seen.has(preview.url)) {
          URL.revokeObjectURL(preview.url)
          seen.add(preview.url)
        }
      }
      return {}
    })
    pendingDocumentPreviewRef.current = null
    knownDocumentIdsRef.current = new Set()
    setDocumentViewer(null)
  }, [isOpen])

  useEffect(() => {
    if (!documentViewer) {
      return
    }
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation()
        setDocumentViewer(null)
      }
    }
    window.addEventListener('keydown', onEscape, true)
    return () => window.removeEventListener('keydown', onEscape, true)
  }, [documentViewer])

  useEffect(() => {
    if (!isOpen || isKycOrKybRejected) {
      return
    }

    const hasBusiness =
      Boolean(businessQuery.data?.legalName) ||
      Boolean(profileQuery.data?.businessProfile?.legalName) ||
      Boolean(readKycBusinessDraft(merchantId)?.form.legalName)
    const hasPersons =
      (personsQuery.data?.items.length ?? 0) > 0 ||
      (profileQuery.data?.personsCount ?? 0) > 0
    const docsCheck = evaluateSupportingDocumentsCompleteness({
      persons: personsQuery.data?.items ?? [],
      documents: documentsQuery.data?.items ?? [],
    })

    if (hasBusiness) {
      markStepSuccessful(merchantId, 'business')
    }
    if (hasPersons) {
      markStepSuccessful(merchantId, 'persons')
    }
    if (docsCheck.isComplete) {
      markStepSuccessful(merchantId, 'documents')
    }
  }, [
    businessQuery.data,
    documentsQuery.data,
    isKycOrKybRejected,
    isOpen,
    markStepSuccessful,
    merchantId,
    personsQuery.data,
    profileQuery.data?.businessProfile?.legalName,
    profileQuery.data?.personsCount,
  ])

  useEffect(() => {
    const items = documentsQuery.data?.items ?? []
    const pending = pendingDocumentPreviewRef.current
    const previousIds = knownDocumentIdsRef.current
    const newItem = items.find((item) => !previousIds.has(item.id))
    knownDocumentIdsRef.current = new Set(items.map((item) => item.id))
    if (!pending || !newItem) {
      return
    }
    pendingDocumentPreviewRef.current = null
    const nextPreviews = {
      ...documentPreviewsRef.current,
      [newItem.id]: pending,
    }
    if (newItem.fileReference) {
      nextPreviews[newItem.fileReference] = pending
    }
    documentPreviewsRef.current = nextPreviews
    setDocumentPreviews(nextPreviews)
  }, [documentsQuery.data])

  useEffect(() => {
    if (!isOpen) {
      return
    }
    if (hasHydratedBusiness) {
      return
    }
    if (businessQuery.isLoading || profileQuery.isLoading) {
      return
    }
    if (!businessQuery.isFetched || !profileQuery.isFetched) {
      return
    }

    const draft = readKycBusinessDraft(merchantId)
    const picked = pickRichestBusinessSource({
      apiBusiness: businessQuery.data,
      draft,
      profileBusiness: profileQuery.data?.businessProfile,
      profileEmail: profileQuery.data?.email,
    })

    let nextForm = picked.form
    let nextPhoneCode = picked.phoneCode

    if (picked.contactPhoneRaw) {
      const split = splitContactPhone(
        picked.contactPhoneRaw,
        phoneCodeOptions.map((option) => option.value),
      )
      nextPhoneCode = split.phoneCode
      nextForm = {
        ...nextForm,
        contactPhone: split.contactPhone || nextForm.contactPhone,
      }
    }

    setBusinessForm(nextForm)
    setSelectedPhoneCode(nextPhoneCode)
    setHasHydratedBusiness(true)
  }, [
    businessQuery.data,
    businessQuery.isFetched,
    businessQuery.isLoading,
    hasHydratedBusiness,
    isOpen,
    merchantId,
    profileQuery.data?.businessProfile,
    profileQuery.data?.email,
    profileQuery.isFetched,
    profileQuery.isLoading,
  ])

  useEffect(() => {
    if (!isOpen) {
      return
    }
    // Only seed dial code from IP when the user has no saved phone yet.
    if (hasHydratedBusiness && businessForm.contactPhone.trim().length > 0) {
      return
    }
    const countryCode = ipCountryCodeQuery.data
    if (!countryCode) {
      return
    }
    const dialCode = getDialCodeForCountry(countryCode)
    if (dialCode && !businessForm.contactPhone.trim()) {
      setSelectedPhoneCode(dialCode)
    }
  }, [
    businessForm.contactPhone,
    hasHydratedBusiness,
    ipCountryCodeQuery.data,
    isOpen,
  ])

  useEffect(() => {
    if (personsQuery.data && personsQuery.data.items.length > 0) {
      markStepSuccessful(merchantId, 'persons')
    }
  }, [markStepSuccessful, merchantId, personsQuery.data])

  const docsCompleteness = useMemo(
    () =>
      evaluateSupportingDocumentsCompleteness({
        persons: personsQuery.data?.items ?? [],
        documents: documentsQuery.data?.items ?? [],
      }),
    [documentsQuery.data?.items, personsQuery.data?.items],
  )

  useEffect(() => {
    if (documentsQuery.data && docsCompleteness.isComplete) {
      markStepSuccessful(merchantId, 'documents')
    }
  }, [docsCompleteness.isComplete, documentsQuery.data, markStepSuccessful, merchantId])

  const personCount = personsQuery.data?.items.length ?? 0
  const documentCount = documentsQuery.data?.items.length ?? 0

  const selectedDocumentPerson = useMemo(
    () =>
      (personsQuery.data?.items ?? []).find(
        (person) => person.id === documentForm.merchantPersonId,
      ) ?? null,
    [documentForm.merchantPersonId, personsQuery.data?.items],
  )

  const mergedDocumentTypeOptions = useMemo(
    () => getMergedDocumentTypeOptions(personsQuery.data?.items ?? []),
    [personsQuery.data?.items],
  )

  const activeDocumentTypeOptions = useMemo(
    () =>
      mergedDocumentTypeOptions.map(({ label, value }) => ({ label, value })),
    [mergedDocumentTypeOptions],
  )

  const resolvedDocumentTypeValue = useMemo(
    () =>
      mergedDocumentTypeOptions.some(
        (opt) => opt.value === documentForm.documentType,
      )
        ? documentForm.documentType
        : (mergedDocumentTypeOptions[0]?.value ?? 'registration_certificate'),
    [documentForm.documentType, mergedDocumentTypeOptions],
  )

  const isPendingVerification =
    !isKycOrKybRejected &&
    (submitKycMutation.data?.status === 'submitted' ||
      (resolvedKycStatus === 'pending' &&
        resolvedBusinessProfileStatus === 'submitted'))

  const canAccessPersons =
    merchantProgress?.lastSuccessfulStep === 'business' ||
    merchantProgress?.lastSuccessfulStep === 'persons' ||
    merchantProgress?.lastSuccessfulStep === 'documents' ||
    merchantProgress?.lastSuccessfulStep === 'submit' ||
    activeStep === 'persons'
  const canAccessDocuments =
    personCount > 0 ||
    merchantProgress?.lastSuccessfulStep === 'persons' ||
    merchantProgress?.lastSuccessfulStep === 'documents' ||
    merchantProgress?.lastSuccessfulStep === 'submit' ||
    activeStep === 'documents'
  const canAccessSubmit =
    docsCompleteness.isComplete ||
    (merchantProgress?.isSubmitted === true && isPendingVerification) ||
    activeStep === 'submit'

  const availableSteps = useMemo(() => {
    return stepOrder.filter((step) => {
      if (step === 'business') {
        return true
      }
      if (step === 'persons') {
        return canAccessPersons
      }
      if (step === 'documents') {
        return canAccessDocuments
      }
      return canAccessSubmit
    })
  }, [canAccessDocuments, canAccessPersons, canAccessSubmit])

  const stepIndex = stepOrder.indexOf(activeStep)
  const progressPercent = ((stepIndex + 1) / stepOrder.length) * 100
  const nextStepIndex = stepIndex + 1
  const nextStep = nextStepIndex < stepOrder.length ? stepOrder[nextStepIndex] : null
  const canMoveNext = nextStep ? availableSteps.includes(nextStep) : false
  const isAddingDocumentPending =
    addDocumentMutation.isPending ||
    createDocumentUploadUrlMutation.isPending ||
    isUploadingDocument

  async function handleBusinessSubmit() {
    setBusinessError(null)
    const nextBusinessFieldErrors = {
      legalName: businessForm.legalName.trim().length === 0,
      registeredAddress: businessForm.registeredAddress.trim().length === 0,
      contactPhone: businessForm.contactPhone.trim().length === 0,
      contactEmail:
        businessForm.contactEmail.trim().length === 0 ||
        !isValidEmail(businessForm.contactEmail.trim()),
    }
    setBusinessFieldErrors(nextBusinessFieldErrors)

    if (Object.values(nextBusinessFieldErrors).some(Boolean)) {
      setBusinessError('Please fill all required business fields correctly.')
      return
    }

    try {
      const payload = {
        legalName: businessForm.legalName.trim(),
        tradingName: businessForm.tradingName.trim() || undefined,
        businessType: businessForm.businessType,
        registrationNumber: businessForm.registrationNumber.trim() || undefined,
        incorporationDate: toIsoDate(businessForm.incorporationDate),
        industry: businessForm.industry.trim() || undefined,
        registeredAddress: businessForm.registeredAddress.trim(),
        operatingAddress: businessForm.operatingAddress.trim() || undefined,
        taxId: businessForm.taxId.trim() || undefined,
        contactPhone: `${selectedPhoneCode}${businessForm.contactPhone.trim()}`,
        contactEmail: businessForm.contactEmail.trim(),
      }
      await businessMutation.mutateAsync(payload)
      writeKycBusinessDraft(merchantId, businessForm, selectedPhoneCode)
      markStepSuccessful(merchantId, 'business')
      setActiveStep('persons')
    } catch (error) {
      setBusinessError(
        error instanceof Error
          ? error.message
          : 'Unable to save business profile right now.',
      )
    }
  }

  async function handleAddPerson() {
    setPersonError(null)
    const existingPeople = personsQuery.data?.items ?? []
    const nextPersonFieldErrors = getPersonFormFieldErrors(
      {
        fullName: personForm.fullName,
        nationality: personForm.nationality,
        dateOfBirth: personForm.dateOfBirth,
        idType: personForm.idType,
        idNumber: personForm.idNumber,
        address: personForm.address,
        ownershipPercentage: personForm.ownershipPercentage,
      },
      existingPeople,
    )
    setPersonFieldErrors(nextPersonFieldErrors)

    const isDuplicate = isDuplicatePerson(existingPeople, {
      fullName: personForm.fullName,
      role: personForm.role,
      idNumber: personForm.idNumber,
    })

    const validationMessage = getPersonFormErrorMessage(
      {
        fullName: personForm.fullName,
        nationality: personForm.nationality,
        dateOfBirth: personForm.dateOfBirth,
        idType: personForm.idType,
        idNumber: personForm.idNumber,
        address: personForm.address,
        ownershipPercentage: personForm.ownershipPercentage,
      },
      nextPersonFieldErrors,
      { isDuplicate, existingPeople },
    )
    if (validationMessage) {
      setPersonError(validationMessage)
      return
    }

    try {
      await addPersonMutation.mutateAsync({
        role: personForm.role as 'director' | 'ubo' | 'authorized_signatory',
        fullName: personForm.fullName.trim(),
        nationality: personForm.nationality.trim(),
        dateOfBirth: toIsoDate(personForm.dateOfBirth) as string,
        idType: mapPersonIdTypeToApiValue(
          personForm.nationality,
          personForm.idType,
        ),
        idNumber: personForm.idNumber.trim(),
        address: personForm.address.trim(),
        ownershipPercentage: personForm.ownershipPercentage
          ? Number(personForm.ownershipPercentage)
          : undefined,
      })
      markStepSuccessful(merchantId, 'persons')
      setPersonForm((previous) => ({
        ...previous,
        fullName: '',
        dateOfBirth: '',
        idType: '',
        idNumber: '',
        address: '',
        ownershipPercentage: '',
      }))
      setPersonFieldErrors({})
      setActiveStep('documents')
    } catch (error) {
      setPersonError(
        error instanceof Error ? error.message : 'Unable to add person right now.',
      )
    }
  }

  async function performDocumentUpload(params: {
    file: File
    documentTypeValue: string
    documentTypeApiValue: string
    documentLabel: string
    documentNumber: string
    merchantPersonId: string
    replaceExistingDocument?: KycDocumentListItem | null
  }) {
    setDocumentError(null)
    // Validate the file's actual bytes before anything is uploaded, and send
    // the verified type rather than the browser-reported file.type.
    const validation = await validateUpload(params.file, DOCUMENT_UPLOAD_POLICY)
    if (!validation.ok) {
      setDocumentError(validation.error)
      setDocumentFieldErrors((previous) => ({ ...previous, selectedFile: true }))
      return
    }

    try {
      const uploadUrlData = await createDocumentUploadUrlMutation.mutateAsync({
        documentType: params.documentTypeApiValue,
        filename: params.file.name,
        contentType: validation.mimeType,
        merchantPersonId: params.merchantPersonId.trim() || undefined,
      })

      setIsUploadingDocument(true)
      await uploadDocumentToSignedUrl({
        uploadUrl: uploadUrlData.uploadUrl,
        bucket: uploadUrlData.bucket,
        path: uploadUrlData.path,
        uploadToken: uploadUrlData.uploadToken,
        file: params.file,
        contentType: validation.mimeType,
      })
      setIsUploadingDocument(false)

      if (
        params.replaceExistingDocument &&
        params.replaceExistingDocument.status === 'pending'
      ) {
        const oldDoc = params.replaceExistingDocument
        setDeletingDocumentId(oldDoc.id)
        try {
          await deleteDocumentMutation.mutateAsync(oldDoc.id)
          const oldKeys = [
            oldDoc.id,
            oldDoc.fileReference,
            oldDoc.fileName,
            oldDoc.filename,
          ].filter((k): k is string => Boolean(k?.trim()))
          setDocMetaState({
            merchantId,
            map: removeKycDocumentUiMeta(merchantId, oldKeys),
          })
          setDocumentPreviews((previous) => {
            const next = { ...previous }
            const revoked = new Set<string>()
            for (const key of oldKeys) {
              const oldPreview = next[key]
              if (oldPreview && !revoked.has(oldPreview.url)) {
                URL.revokeObjectURL(oldPreview.url)
                revoked.add(oldPreview.url)
              }
              delete next[key]
            }
            documentPreviewsRef.current = next
            return next
          })
        } finally {
          setDeletingDocumentId(null)
        }
      }

      const preview = {
        url: URL.createObjectURL(params.file),
        fileName: params.file.name,
      }
      pendingDocumentPreviewRef.current = preview

      try {
        const created = await addDocumentMutation.mutateAsync({
          documentType: params.documentTypeApiValue,
          fileReference: uploadUrlData.fileReference,
          documentNumber: params.documentNumber.trim() || undefined,
          merchantPersonId: params.merchantPersonId.trim() || undefined,
        })
        const previewKeys = [
          created.id,
          uploadUrlData.fileReference,
          uploadUrlData.path,
          params.file.name,
        ].filter((key): key is string => Boolean(key?.trim()))
        const nextPreviews = { ...documentPreviewsRef.current }
        for (const key of previewKeys) {
          nextPreviews[key] = preview
        }
        documentPreviewsRef.current = nextPreviews
        setDocumentPreviews(nextPreviews)

        const metaKeys = [created.id, uploadUrlData.fileReference].filter(
          (key): key is string => Boolean(key?.trim()),
        )
        setDocMetaState({
          merchantId,
          map: writeKycDocumentUiMeta(merchantId, metaKeys, {
            uiType: params.documentTypeValue,
            label: params.documentLabel,
            fileName: params.file.name,
          }),
        })
      } catch (error) {
        URL.revokeObjectURL(preview.url)
        pendingDocumentPreviewRef.current = null
        throw error
      }

      setPendingDuplicateDoc(null)
      setDocumentForm((previous) => ({
        ...previous,
        documentNumber: '',
      }))
      setSelectedDocumentFile(null)
      setDocumentFieldErrors({})
    } catch (error) {
      setIsUploadingDocument(false)
      setDocumentError(
        error instanceof Error ? error.message : 'Unable to add document right now.',
      )
    }
  }

  async function handleAddDocument() {
    setDocumentError(null)
    setPendingDuplicateDoc(null)
    const nextDocumentFieldErrors = {
      selectedFile: !selectedDocumentFile,
    }
    setDocumentFieldErrors(nextDocumentFieldErrors)

    if (Object.values(nextDocumentFieldErrors).some(Boolean) || !selectedDocumentFile) {
      setDocumentError('Please select a file to upload.')
      return
    }

    const documentTypeValue = resolvedDocumentTypeValue
    const documentTypeApiValue = resolveDocumentApiType(
      documentTypeValue,
      selectedDocumentPerson,
      mergedDocumentTypeOptions,
    )
    const activeOption = mergedDocumentTypeOptions.find(
      (opt) => opt.value === documentTypeValue,
    )
    const documentLabel =
      activeOption?.label ?? formatDocumentTypeLabel(documentTypeValue)

    const duplicate = findDuplicateDocument({
      existingDocuments: documentsQuery.data?.items ?? [],
      docMetaMap,
      targetUiType: documentTypeValue,
      targetApiType: documentTypeApiValue,
      merchantPersonId: documentForm.merchantPersonId,
    })

    if (duplicate) {
      setPendingDuplicateDoc({
        existingDocument: duplicate,
        documentLabel,
        personLabel: selectedDocumentPerson?.fullName ?? null,
        file: selectedDocumentFile,
        documentTypeValue,
        documentTypeApiValue,
        documentNumber: documentForm.documentNumber,
        merchantPersonId: documentForm.merchantPersonId,
      })
      return
    }

    await performDocumentUpload({
      file: selectedDocumentFile,
      documentTypeValue,
      documentTypeApiValue,
      documentLabel,
      documentNumber: documentForm.documentNumber,
      merchantPersonId: documentForm.merchantPersonId,
    })
  }

  async function handleConfirmReplaceDuplicate() {
    if (!pendingDuplicateDoc) {
      return
    }
    await performDocumentUpload({
      file: pendingDuplicateDoc.file,
      documentTypeValue: pendingDuplicateDoc.documentTypeValue,
      documentTypeApiValue: pendingDuplicateDoc.documentTypeApiValue,
      documentLabel: pendingDuplicateDoc.documentLabel,
      documentNumber: pendingDuplicateDoc.documentNumber,
      merchantPersonId: pendingDuplicateDoc.merchantPersonId,
      replaceExistingDocument: pendingDuplicateDoc.existingDocument,
    })
  }

  function handleCancelDuplicate() {
    setPendingDuplicateDoc(null)
    setSelectedDocumentFile(null)
    setDocumentFieldErrors({})
    setDocumentError(null)
  }

  function findLocalDocumentPreview(document: KycDocumentListItem) {
    const keys = [
      document.id,
      document.fileReference,
      document.fileName,
      document.filename,
    ].filter((key): key is string => Boolean(key?.trim()))
    for (const key of keys) {
      const preview = documentPreviewsRef.current[key] ?? documentPreviews[key]
      if (preview) {
        return preview
      }
    }
    return pendingDocumentPreviewRef.current
  }

  function openDocumentViewer(url: string, title: string, fileName?: string) {
    if (!isPreviewableDocumentUrl(url)) {
      setDocumentError('Unable to open this document right now.')
      return false
    }
    setDocumentViewer({
      url,
      title,
      kind: resolveDocumentPreviewKind(fileName, url),
    })
    return true
  }

  function handleViewDocument(document: KycDocumentListItem) {
    setDocumentError(null)
    const title = toTitleCaseFromSnake(document.documentType)
    const preview = findLocalDocumentPreview(document)
    if (!preview) {
      setDocumentError(
        'Preview is only available for files you uploaded in this session.',
      )
      return
    }
    openDocumentViewer(preview.url, preview.fileName || title, preview.fileName)
  }

  async function handleDeleteDocument(document: KycDocumentListItem) {
    if (document.status !== 'pending' || deleteDocumentMutation.isPending) {
      return
    }
    setDocumentError(null)
    setDeletingDocumentId(document.id)
    try {
      await deleteDocumentMutation.mutateAsync(document.id)
      const previewKeys = [
        document.id,
        document.fileReference,
        document.fileName,
        document.filename,
      ].filter((key): key is string => Boolean(key?.trim()))
      setDocMetaState({
        merchantId,
        map: removeKycDocumentUiMeta(merchantId, previewKeys),
      })
      setDocumentPreviews((previous) => {
        const next = { ...previous }
        const revoked = new Set<string>()
        for (const key of previewKeys) {
          const preview = next[key]
          if (preview && !revoked.has(preview.url)) {
            URL.revokeObjectURL(preview.url)
            revoked.add(preview.url)
          }
          delete next[key]
        }
        documentPreviewsRef.current = next
        return next
      })
      if (documentViewer) {
        setDocumentViewer(null)
      }
    } catch (error) {
      setDocumentError(
        error instanceof Error
          ? error.message
          : 'Unable to delete this document right now.',
      )
    } finally {
      setDeletingDocumentId(null)
    }
  }

  async function handleSubmitKyc() {
    setSubmitError(null)
    if (!merchantProgress?.lastSuccessfulStep) {
      setSubmitError('Complete the business profile step first.')
      return
    }
    if (personCount <= 0) {
      setSubmitError('Add at least one person before submitting KYC.')
      return
    }
    if (!docsCompleteness.isComplete) {
      setSubmitError(
        docsCompleteness.blockingErrors[0] ??
          'Upload all required business KYB and Director/UBO identity documents before submitting.',
      )
      return
    }
    try {
      await submitKycMutation.mutateAsync()
      markSubmitted(merchantId)
      setActiveStep('submit')
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'Unable to submit KYC right now.',
      )
    }
  }

  const personById = useMemo(() => {
    const map = new Map<string, KycPersonListItem>()
    for (const person of personsQuery.data?.items ?? []) {
      map.set(person.id, person)
    }
    return map
  }, [personsQuery.data?.items])

  const reviewPersonNames = (personsQuery.data?.items ?? []).map((person) => {
    const roleLabel = isAutomaticUbo(person.ownershipPercentage, person.role)
      ? `${toTitleCaseFromSnake(person.role)} · UBO`
      : toTitleCaseFromSnake(person.role)
    return `${person.fullName} (${roleLabel})`
  })
  const reviewDocumentLabels = (documentsQuery.data?.items ?? []).map(
    (document) => {
      const preview = findLocalDocumentPreview(document)
      const meta = findDocumentUiMeta(document, docMetaMap)
      const typeLabel = formatDocumentTypeLabel(document.documentType, meta?.label)
      const owner = document.merchantPersonId
        ? personById.get(document.merchantPersonId)
        : undefined
      const ownerSuffix = owner
        ? ` — ${owner.fullName}`
        : isKybBusinessDocument(document.documentType)
          ? ' — Business (KYB)'
          : ''
      const fileName = preview?.fileName?.trim() || meta?.fileName?.trim() || document.fileName?.trim()
      return fileName
        ? `${typeLabel} (${fileName})${ownerSuffix}`
        : `${typeLabel}${ownerSuffix}`
    },
  )

  function renderPrimaryCta() {
    if (activeStep === 'business') {
      return (
        <Button
          onClick={handleBusinessSubmit}
          disabled={businessMutation.isPending}
          className="px-4"
        >
          {businessMutation.isPending ? (
            <LoadingButtonLabel label="Saving..." />
          ) : (
            <PrimaryCtaLabel label="Save and continue" showArrow />
          )}
        </Button>
      )
    }

    if (activeStep === 'submit') {
      if (isPendingVerification) {
        return null
      }
      return (
        <Button
          onClick={handleSubmitKyc}
          disabled={submitKycMutation.isPending}
          className="px-4"
        >
          {submitKycMutation.isPending ? (
            <LoadingButtonLabel label="Submitting..." />
          ) : (
            'Submit KYC'
          )}
        </Button>
      )
    }

    if (!nextStep) {
      return null
    }

    return (
      <Button
        onClick={() => setActiveStep(nextStep)}
        disabled={!canMoveNext}
        className="px-4"
      >
        <PrimaryCtaLabel label="Continue" showArrow />
      </Button>
    )
  }

  function renderStepActions() {
    const primaryCta = renderPrimaryCta()

    return (
      <div className="kyb-wizard-step-actions">
        <Button variant="ghost" onClick={onClose} className="px-4">
          Save & close
        </Button>
        {primaryCta}
      </div>
    )
  }

  return (
    <>
    <Dialog
      isOpen={isOpen}
      onClose={() => {
        if (documentViewer) {
          setDocumentViewer(null)
          return
        }
        onClose()
      }}
      showCloseButton={false}
      bodyVariant="plain"
      maxWidthClassName="max-w-6xl"
      contentClassName="!p-0 !overflow-hidden"
    >
      <div className="kyb-wizard">
        <div className="kyb-wizard-progress" aria-hidden>
          <div
            className="kyb-wizard-progress-bar"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <header className="kyb-wizard-header">
          <div className="kyb-wizard-header-main">
            <div className="kyb-wizard-header-icon">
              <KybIconShield />
            </div>
            <div>
              <h2 className="kyb-wizard-title">Verify your business</h2>
              <p className="kyb-wizard-subtitle">
                Submit business details, key people, and supporting documents so we
                can activate your account.
              </p>
            </div>
          </div>
          <div className="kyb-wizard-header-actions">
            <button
              type="button"
              className="kyb-wizard-close"
              onClick={onClose}
              aria-label="Close"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d="M5.22 5.22a.75.75 0 0 1 1.06 0L10 8.94l3.72-3.72a.75.75 0 1 1 1.06 1.06L11.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06L10 11.06l-3.72 3.72a.75.75 0 1 1-1.06-1.06L8.94 10 5.22 6.28a.75.75 0 0 1 0-1.06Z" />
              </svg>
            </button>
          </div>
        </header>

        <div className="kyb-wizard-body">
          <aside className="kyb-wizard-sidebar">
            <nav className="kyb-wizard-steps" aria-label="KYC steps">
              {stepMeta.map((step, index) => {
                const isActive = step.id === activeStep
                const isDone =
                  (isPendingVerification && step.id === 'submit') ||
                  (merchantProgress?.lastSuccessfulStep
                    ? stepOrder.indexOf(merchantProgress.lastSuccessfulStep) >=
                      index
                    : false)
                const isLocked = !availableSteps.includes(step.id) && !isActive
                const StepIcon = step.Icon

                return (
                  <button
                    key={step.id}
                    type="button"
                    className={`kyb-wizard-step${isActive ? ' kyb-wizard-step--active' : ''}${isDone && !isActive ? ' kyb-wizard-step--done' : ''}`}
                    onClick={() => {
                      if (!isLocked) {
                        setActiveStep(step.id)
                      }
                    }}
                    disabled={isLocked}
                  >
                    <span className="kyb-wizard-step-icon">
                      <StepIcon />
                    </span>
                    <span className="kyb-wizard-step-copy">
                      <p className="kyb-wizard-step-title">{step.label}</p>
                      <p className="kyb-wizard-step-meta">{step.estimate}</p>
                    </span>
                  </button>
                )
              })}
            </nav>

            <div className="kyb-wizard-why">
              <p className="kyb-wizard-why-title">
                <KybIconInfo />
                Why we ask
              </p>
              <p className="kyb-wizard-why-copy">
                We verify legal entity, ownership, and documents to meet compliance
                requirements and keep payments secure for everyone.
              </p>
            </div>
          </aside>

          <div className="kyb-wizard-main">
            <div className="kyb-wizard-mobile-steps" aria-label="KYC steps">
              {stepMeta.map((step, index) => {
                const isActive = step.id === activeStep
                const isLocked =
                  !availableSteps.includes(step.id) && !isActive
                const StepIcon = step.Icon

                return (
                  <button
                    key={step.id}
                    type="button"
                    className={`kyb-wizard-mobile-step${isActive ? ' kyb-wizard-mobile-step--active' : ''}`}
                    onClick={() => {
                      if (!isLocked) {
                        setActiveStep(step.id)
                      }
                    }}
                    disabled={isLocked}
                    aria-label={`${getStepLabel(step.id)}, step ${index + 1}`}
                  >
                    <StepIcon />
                    <span>{step.label}</span>
                  </button>
                )
              })}
            </div>

            {activeStep === 'business' ? (
              <>
                {businessForm.legalName.trim() ? (
                  <p className="mb-3 [font-family:var(--font-body)] text-sm text-(--dash-fg-muted)">
                    Showing saved business details for this merchant. Update
                    anything that changed, then continue.
                  </p>
                ) : null}
                <section className="kyb-section">
                  <div className="kyb-section-head">
                    <span className="kyb-section-icon">
                      <KybIconGlobe />
                    </span>
                    <div>
                      <h3 className="kyb-section-title">Legal entity</h3>
                      <p className="kyb-section-desc">
                        Tell us how your business is structured.
                      </p>
                    </div>
                  </div>
                  <div className="kyb-field-grid">
                    <label className="kyb-field">
                      <span className="kyb-field-label">
                        Business type
                        <span className="kyb-req">*</span>
                      </span>
                      <DropdownSelect
                        options={businessTypeOptions}
                        value={businessForm.businessType}
                        onChange={(nextValue) =>
                          setBusinessForm((previous) => ({
                            ...previous,
                            businessType: nextValue,
                          }))
                        }
                        ariaLabel="Business type"
                        className="w-full"
                      />
                      <p className="kyb-field-hint">
                        <KybIconInfo />
                        Choose the structure that matches your legal registration.
                      </p>
                    </label>
                    <label className="kyb-field">
                      <span className="kyb-field-label">Industry optional</span>
                      <Input
                        value={businessForm.industry}
                        onChange={(event) =>
                          setBusinessForm((previous) => ({
                            ...previous,
                            industry: event.target.value,
                          }))
                        }
                      />
                    </label>
                  </div>
                </section>

                <section className="kyb-section">
                  <div className="kyb-section-head">
                    <span className="kyb-section-icon">
                      <KybIconDocument />
                    </span>
                    <div>
                      <h3 className="kyb-section-title">Registration details</h3>
                      <p className="kyb-section-desc">
                        Use names and numbers exactly as on official filings.
                      </p>
                    </div>
                  </div>
                  <div className="kyb-field-grid">
                    <label className="kyb-field">
                      <span className="kyb-field-label">
                        Legal name
                        <span className="kyb-req">*</span>
                      </span>
                      <Input
                        value={businessForm.legalName}
                        onChange={(event) => {
                          setBusinessForm((previous) => ({
                            ...previous,
                            legalName: event.target.value,
                          }))
                          if (businessFieldErrors.legalName) {
                            setBusinessFieldErrors((previous) => ({
                              ...previous,
                              legalName: false,
                            }))
                          }
                        }}
                        className={
                          businessFieldErrors.legalName
                            ? requiredInputErrorClassName
                            : undefined
                        }
                      />
                    </label>
                    <label className="kyb-field">
                      <span className="kyb-field-label">Trading name optional</span>
                      <Input
                        value={businessForm.tradingName}
                        onChange={(event) =>
                          setBusinessForm((previous) => ({
                            ...previous,
                            tradingName: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <label className="kyb-field">
                      <span className="kyb-field-label">Registration number</span>
                      <Input
                        value={businessForm.registrationNumber}
                        onChange={(event) =>
                          setBusinessForm((previous) => ({
                            ...previous,
                            registrationNumber: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <label className="kyb-field">
                      <span className="kyb-field-label">Incorporation date</span>
                      <Input
                        type="date"
                        value={businessForm.incorporationDate}
                        onChange={(event) =>
                          setBusinessForm((previous) => ({
                            ...previous,
                            incorporationDate: event.target.value,
                          }))
                        }
                      />
                    </label>
                  </div>
                </section>

                <section className="kyb-section">
                  <div className="kyb-section-head">
                    <span className="kyb-section-icon">
                      <KybIconBuilding />
                    </span>
                    <div>
                      <h3 className="kyb-section-title">Addresses</h3>
                      <p className="kyb-section-desc">
                        Registered and operating locations for your business.
                      </p>
                    </div>
                  </div>
                  <div className="kyb-field-grid">
                    <label className="kyb-field kyb-field--full">
                      <span className="kyb-field-label">
                        Registered address
                        <span className="kyb-req">*</span>
                      </span>
                      <Input
                        value={businessForm.registeredAddress}
                        onChange={(event) => {
                          setBusinessForm((previous) => ({
                            ...previous,
                            registeredAddress: event.target.value,
                          }))
                          if (businessFieldErrors.registeredAddress) {
                            setBusinessFieldErrors((previous) => ({
                              ...previous,
                              registeredAddress: false,
                            }))
                          }
                        }}
                        className={
                          businessFieldErrors.registeredAddress
                            ? requiredInputErrorClassName
                            : undefined
                        }
                      />
                    </label>
                    <label className="kyb-field kyb-field--full">
                      <span className="kyb-field-label">
                        Operating address optional
                      </span>
                      <Input
                        value={businessForm.operatingAddress}
                        onChange={(event) =>
                          setBusinessForm((previous) => ({
                            ...previous,
                            operatingAddress: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <label className="kyb-field">
                      <span className="kyb-field-label">Tax ID</span>
                      <Input
                        value={businessForm.taxId}
                        onChange={(event) =>
                          setBusinessForm((previous) => ({
                            ...previous,
                            taxId: event.target.value,
                          }))
                        }
                      />
                    </label>
                  </div>
                </section>

                <section className="kyb-section">
                  <div className="kyb-section-head">
                    <span className="kyb-section-icon">
                      <KybIconPhone />
                    </span>
                    <div>
                      <h3 className="kyb-section-title">Contact</h3>
                      <p className="kyb-section-desc">
                        How we reach someone authorized for this account.
                      </p>
                    </div>
                  </div>
                  <div className="kyb-field-grid">
                    <label className="kyb-field kyb-field--full">
                      <span className="kyb-field-label">
                        Contact phone
                        <span className="kyb-req">*</span>
                      </span>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                        <DropdownSelect
                          options={phoneCodeDropdownOptions}
                          value={selectedPhoneCode}
                          onChange={setSelectedPhoneCode}
                          ariaLabel="Phone country code"
                          className="w-full sm:w-48 sm:shrink-0"
                        />
                        <Input
                          value={businessForm.contactPhone}
                          onChange={(event) => {
                            setBusinessForm((previous) => ({
                              ...previous,
                              contactPhone: event.target.value,
                            }))
                            if (businessFieldErrors.contactPhone) {
                              setBusinessFieldErrors((previous) => ({
                                ...previous,
                                contactPhone: false,
                              }))
                            }
                          }}
                          placeholder="Phone number"
                          className={
                            businessFieldErrors.contactPhone
                              ? `min-w-0 flex-1 ${requiredInputErrorClassName}`
                              : 'min-w-0 flex-1'
                          }
                        />
                      </div>
                    </label>
                    <label className="kyb-field kyb-field--full">
                      <span className="kyb-field-label">
                        Contact email
                        <span className="kyb-req">*</span>
                      </span>
                      <Input
                        type="email"
                        value={businessForm.contactEmail}
                        onChange={(event) => {
                          setBusinessForm((previous) => ({
                            ...previous,
                            contactEmail: event.target.value,
                          }))
                          if (businessFieldErrors.contactEmail) {
                            setBusinessFieldErrors((previous) => ({
                              ...previous,
                              contactEmail: false,
                            }))
                          }
                        }}
                        className={
                          businessFieldErrors.contactEmail
                            ? requiredInputErrorClassName
                            : undefined
                        }
                      />
                    </label>
                  </div>
                </section>

                {businessError ? (
                  <p className="text-sm text-rose-600">{businessError}</p>
                ) : null}

                {renderStepActions()}
              </>
            ) : null}

            {activeStep === 'persons' ? (
              <>
                <section className="kyb-section">
                  <div className="kyb-section-head">
                    <span className="kyb-section-icon">
                      <KybIconPeople />
                    </span>
                    <div>
                      <h3 className="kyb-section-title">
                        Directors and beneficial owners
                      </h3>
                      <p className="kyb-section-desc">
                        Previously added people are listed below. You can add
                        another person or continue to the Documents section.
                      </p>
                    </div>
                  </div>
                  <div className="kyb-field-grid">
                    <label className="kyb-field">
                      <span className="kyb-field-label">
                        Role
                        <span className="kyb-req">*</span>
                      </span>
                      <DropdownSelect
                        options={personRoleOptions}
                        value={personForm.role}
                        onChange={(nextValue) =>
                          setPersonForm((previous) => ({
                            ...previous,
                            role: nextValue,
                          }))
                        }
                        ariaLabel="Person role"
                        className="w-full"
                      />
                    </label>
                    <label className="kyb-field">
                      <span className="kyb-field-label">
                        Full name
                        <span className="kyb-req">*</span>
                      </span>
                      <Input
                        value={personForm.fullName}
                        onChange={(event) => {
                          setPersonForm((previous) => ({
                            ...previous,
                            fullName: event.target.value,
                          }))
                          if (personFieldErrors.fullName) {
                            setPersonFieldErrors((previous) => ({
                              ...previous,
                              fullName: false,
                            }))
                          }
                        }}
                        className={
                          personFieldErrors.fullName
                            ? requiredInputErrorClassName
                            : undefined
                        }
                      />
                    </label>
                    <label className="kyb-field">
                      <span className="kyb-field-label">
                        Nationality
                        <span className="kyb-req">*</span>
                      </span>
                      <DropdownSelect
                        options={nationalityOptions}
                        value={personForm.nationality}
                        onChange={(nextValue) => {
                          setPersonForm((previous) =>
                            previous.nationality === nextValue
                              ? previous
                              : {
                                  ...previous,
                                  nationality: nextValue,
                                  idType: '',
                                  idNumber: '',
                                },
                          )
                          setPersonError(null)
                          if (
                            personFieldErrors.nationality ||
                            personFieldErrors.idType ||
                            personFieldErrors.idNumber
                          ) {
                            setPersonFieldErrors((previous) => ({
                              ...previous,
                              nationality: false,
                              idType: false,
                              idNumber: false,
                            }))
                          }
                        }}
                        ariaLabel="Nationality"
                        className="w-full"
                      />
                    </label>
                    <label className="kyb-field">
                      <span className="kyb-field-label">
                        Date of birth
                        <span className="kyb-req">*</span>
                      </span>
                      <Input
                        type="date"
                        max={new Date().toISOString().slice(0, 10)}
                        value={personForm.dateOfBirth}
                        onChange={(event) => {
                          setPersonForm((previous) => ({
                            ...previous,
                            dateOfBirth: event.target.value,
                          }))
                          if (personFieldErrors.dateOfBirth) {
                            setPersonFieldErrors((previous) => ({
                              ...previous,
                              dateOfBirth: false,
                            }))
                          }
                        }}
                        className={
                          personFieldErrors.dateOfBirth
                            ? requiredInputErrorClassName
                            : undefined
                        }
                      />
                    </label>
                    <label className="kyb-field">
                      <span className="kyb-field-label">
                        ID type
                        <span className="kyb-req">*</span>
                      </span>
                      <DropdownSelect
                        options={personIdTypeOptions}
                        value={personForm.idType}
                        hasError={Boolean(personFieldErrors.idType)}
                        onChange={(nextValue) => {
                          setPersonForm((previous) => ({
                            ...previous,
                            idType: nextValue,
                            ...(nextValue ? {} : { idNumber: '' }),
                          }))
                          setPersonError(null)
                          if (personFieldErrors.idType || personFieldErrors.idNumber) {
                            setPersonFieldErrors((previous) => ({
                              ...previous,
                              idType: false,
                              ...(nextValue ? {} : { idNumber: false }),
                            }))
                          }
                        }}
                        ariaLabel="Person ID type"
                        className="w-full"
                      />
                    </label>
                    <label className="kyb-field">
                      <span className="kyb-field-label">
                        ID number
                        <span className="kyb-req">*</span>
                      </span>
                      <Input
                        value={personForm.idNumber}
                        disabled={!personForm.idType}
                        placeholder={
                          personForm.idType
                            ? 'Enter ID number'
                            : 'Select ID type first'
                        }
                        onChange={(event) => {
                          if (!personForm.idType) {
                            return
                          }
                          setPersonForm((previous) => ({
                            ...previous,
                            idNumber: event.target.value,
                          }))
                          if (personFieldErrors.idNumber) {
                            setPersonFieldErrors((previous) => ({
                              ...previous,
                              idNumber: false,
                            }))
                          }
                        }}
                        className={
                          !personForm.idType
                            ? 'cursor-not-allowed opacity-60'
                            : personFieldErrors.idNumber
                              ? requiredInputErrorClassName
                              : undefined
                        }
                      />
                    </label>
                    <label className="kyb-field kyb-field--full">
                      <span className="kyb-field-label">
                        Address
                        <span className="kyb-req">*</span>
                      </span>
                      <Input
                        value={personForm.address}
                        onChange={(event) => {
                          setPersonForm((previous) => ({
                            ...previous,
                            address: event.target.value,
                          }))
                          if (personFieldErrors.address) {
                            setPersonFieldErrors((previous) => ({
                              ...previous,
                              address: false,
                            }))
                          }
                        }}
                        className={
                          personFieldErrors.address
                            ? requiredInputErrorClassName
                            : undefined
                        }
                      />
                    </label>
                    <label className="kyb-field">
                      <span className="kyb-field-label">
                        Ownership %{' '}
                        {isAutomaticUbo(personForm.ownershipPercentage, personForm.role) ? (
                          <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            Flagged as UBO (&ge;25%)
                          </span>
                        ) : (
                          'optional'
                        )}
                      </span>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        value={personForm.ownershipPercentage}
                        onChange={(event) =>
                          setPersonForm((previous) => ({
                            ...previous,
                            ownershipPercentage: event.target.value,
                          }))
                        }
                      />
                    </label>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Button
                      onClick={handleAddPerson}
                      disabled={addPersonMutation.isPending}
                      className="px-4"
                    >
                      {addPersonMutation.isPending ? (
                        <LoadingButtonLabel label="Adding..." />
                      ) : (
                        'Add person'
                      )}
                    </Button>
                    <span className="text-sm text-(--dash-fg-muted)">
                      {personCount} person{personCount === 1 ? '' : 's'} added
                    </span>
                  </div>

                  {personError ? (
                    <p className="mt-3 text-sm text-rose-600">{personError}</p>
                  ) : null}
                </section>

                <div className="kyb-list-card">
                  <div
                    className="kyb-list-card-head"
                    style={{ gridTemplateColumns: '1.3fr 1fr 0.8fr' }}
                  >
                    <p>Name</p>
                    <p>Role</p>
                    <p>Status</p>
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    {(personsQuery.data?.items ?? []).map((person) => (
                      <div
                        key={person.id}
                        className="kyb-list-card-row"
                        style={{ gridTemplateColumns: '1.3fr 1fr 0.8fr' }}
                      >
                        <p>{person.fullName}</p>
                        <p>{person.role}</p>
                        <p>
                          {formatKycPersonStatusLabel(
                            person.status,
                            resolvedKycStatus,
                          )}
                        </p>
                      </div>
                    ))}
                    {!personsQuery.isPending && personCount === 0 ? (
                      <p className="kyb-list-card-empty">No persons added yet.</p>
                    ) : null}
                  </div>
                </div>

                {renderStepActions()}
              </>
            ) : null}

            {activeStep === 'documents' ? (
              <>
                <section className="kyb-section">
                  <div className="kyb-section-head">
                    <span className="kyb-section-icon">
                      <KybIconDocument />
                    </span>
                    <div>
                      <h3 className="kyb-section-title">Supporting documents</h3>
                      <p className="kyb-section-desc">
                        Uploaded documents stay listed below after you leave this
                        step. Add another file if needed, then continue to review.
                      </p>
                    </div>
                  </div>
                  <div className="kyb-field-grid">
                    <label className="kyb-field order-1">
                      <span className="kyb-field-label">
                        Document type
                        <span className="kyb-req">*</span>
                      </span>
                      <DropdownSelect
                        options={activeDocumentTypeOptions}
                        value={resolvedDocumentTypeValue}
                        onChange={(nextValue) => {
                          setPendingDuplicateDoc(null)
                          setDocumentError(null)
                          setDocumentForm((previous) => ({
                            ...previous,
                            documentType: nextValue,
                          }))
                        }}
                        ariaLabel="Document type"
                        className="w-full"
                      />
                    </label>
                    <label className="kyb-field order-2">
                      <span className="kyb-field-label">Document number</span>
                      <Input
                        value={documentForm.documentNumber}
                        onChange={(event) => {
                          setPendingDuplicateDoc(null)
                          setDocumentForm((previous) => ({
                            ...previous,
                            documentNumber: event.target.value,
                          }))
                        }}
                      />
                    </label>
                    <label className="kyb-field kyb-field--full order-3">
                      <span className="kyb-field-label">
                        Upload file
                        <span className="kyb-req">*</span>
                      </span>
                      <FileUploadDropzone
                        selectedFile={selectedDocumentFile}
                        onFileChange={(nextFile) => {
                          setPendingDuplicateDoc(null)
                          setSelectedDocumentFile(nextFile)
                          if (documentFieldErrors.selectedFile) {
                            setDocumentFieldErrors((previous) => ({
                              ...previous,
                              selectedFile: false,
                            }))
                          }
                        }}
                        accept={DOCUMENT_UPLOAD_POLICY.accept}
                        error={Boolean(documentFieldErrors.selectedFile)}
                        helperText={`Accepted formats: ${DOCUMENT_UPLOAD_POLICY.label}`}
                      />
                    </label>
                    <label className="kyb-field kyb-field--full order-4">
                      <span className="kyb-field-label">
                        Personal link optional
                      </span>
                      <DropdownSelect
                        options={[
                          { label: 'No person linked', value: '' },
                          ...(personsQuery.data?.items ?? []).map((person) => ({
                            label: `${person.fullName} (${toTitleCaseFromSnake(person.role)})`,
                            value: person.id,
                          })),
                        ]}
                        value={documentForm.merchantPersonId}
                        onChange={(nextValue) => {
                          setPendingDuplicateDoc(null)
                          setDocumentError(null)
                          setDocumentForm((previous) => ({
                            ...previous,
                            merchantPersonId: nextValue,
                          }))
                        }}
                        ariaLabel="Personal link optional"
                        className="w-full"
                      />
                    </label>
                  </div>

                  {pendingDuplicateDoc ? (
                    <div
                      role="alert"
                      className="mt-4 rounded-[10px] border border-amber-400/70 bg-amber-50 p-3.5 text-sm text-amber-950"
                    >
                      <p className="font-medium">
                        &ldquo;{pendingDuplicateDoc.documentLabel}&rdquo; has already
                        been uploaded
                        {pendingDuplicateDoc.personLabel
                          ? ` for ${pendingDuplicateDoc.personLabel}`
                          : ''}
                        . Do you want to upload it again?
                      </p>
                      <p className="mt-1 text-xs text-amber-800">
                        Replacing removes the previous{' '}
                        {pendingDuplicateDoc.existingDocument.status} upload and saves
                        your newly selected file ({pendingDuplicateDoc.file.name}).
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          onClick={() => void handleConfirmReplaceDuplicate()}
                          disabled={isAddingDocumentPending || Boolean(deletingDocumentId)}
                          className="h-8! px-3 text-xs"
                        >
                          {isAddingDocumentPending || deletingDocumentId ? (
                            <LoadingButtonLabel label="Replacing..." />
                          ) : (
                            'Replace existing'
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={handleCancelDuplicate}
                          disabled={isAddingDocumentPending || Boolean(deletingDocumentId)}
                          className="dash-btn-outline h-8! px-3 text-xs"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Button
                      onClick={handleAddDocument}
                      disabled={isAddingDocumentPending || Boolean(pendingDuplicateDoc)}
                      className="px-4"
                    >
                      {isAddingDocumentPending ? (
                        <LoadingButtonLabel
                          label={isUploadingDocument ? 'Uploading...' : 'Adding...'}
                        />
                      ) : (
                        'Add document'
                      )}
                    </Button>
                    <span className="text-sm text-(--dash-fg-muted)">
                      {documentCount} document{documentCount === 1 ? '' : 's'} added
                    </span>
                  </div>

                  {documentError ? (
                    <p className="mt-3 text-sm text-rose-600">{documentError}</p>
                  ) : null}
                </section>

                <div className="kyb-list-card">
                  <div
                    className="kyb-list-card-head"
                    style={{ gridTemplateColumns: documentListGrid }}
                  >
                    <p>Document type</p>
                    <p>Belongs to</p>
                    <p>Status</p>
                    <p>Submitted at</p>
                    <p>File</p>
                  </div>
                  <div className="max-h-56 overflow-y-auto">
                    {(documentsQuery.data?.items ?? []).map((document) => {
                      const preview = findLocalDocumentPreview(document)
                      const meta = findDocumentUiMeta(document, docMetaMap)
                      const displayType = formatDocumentTypeLabel(
                        document.documentType,
                        meta?.label,
                      )
                      const displayFileName =
                        preview?.fileName?.trim() ||
                        meta?.fileName?.trim() ||
                        document.fileName?.trim() ||
                        document.filename?.trim()
                      const owner = document.merchantPersonId
                        ? personById.get(document.merchantPersonId)
                        : undefined
                      const ownerDisplay = owner
                        ? `${owner.fullName} (${toTitleCaseFromSnake(owner.role)})`
                        : document.merchantPersonId
                          ? 'Linked person'
                          : isKybBusinessDocument(document.documentType)
                            ? 'Business (KYB)'
                            : 'Unlinked'

                      return (
                        <div
                          key={document.id}
                          className="kyb-list-card-row items-center"
                          style={{ gridTemplateColumns: documentListGrid }}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">{displayType}</p>
                            {displayFileName ? (
                              <p className="truncate text-xs text-(--dash-fg-muted)">
                                {displayFileName}
                              </p>
                            ) : null}
                          </div>
                          <p className="truncate text-xs text-(--dash-fg-muted)">
                            {ownerDisplay}
                          </p>
                          <p>{document.status}</p>
                          <p>{formatDocumentSubmittedDate(document.submittedAt)}</p>
                          <div className="flex flex-wrap justify-end gap-2">
                            <Button
                              type="button"
                              variant="ghost"
                              className="dash-btn-outline h-8! px-3"
                              onClick={() => handleViewDocument(document)}
                            >
                              View
                            </Button>
                            {document.status === 'pending' ? (
                              <Button
                                type="button"
                                variant="ghost"
                                className="dash-btn-outline h-8! px-3"
                                disabled={deletingDocumentId === document.id}
                                onClick={() => void handleDeleteDocument(document)}
                              >
                                {deletingDocumentId === document.id
                                  ? 'Deleting…'
                                  : 'Delete'}
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      )
                    })}
                    {!documentsQuery.isPending && documentCount === 0 ? (
                      <p className="kyb-list-card-empty">No documents added yet.</p>
                    ) : null}
                  </div>
                </div>

                {renderStepActions()}
              </>
            ) : null}

            {activeStep === 'submit' ? (
              <section className="kyb-section">
                <div className="kyb-section-head">
                  <span className="kyb-section-icon">
                    <KybIconCheck />
                  </span>
                  <div>
                    <h3 className="kyb-section-title">Review and submit</h3>
                    <p className="kyb-section-desc">
                      Final check before submission. Our compliance team will review
                      your KYC package once you submit.
                    </p>
                  </div>
                </div>

                <div className="grid gap-3">
                  <div className="kyb-list-card p-3">
                    <p className="kyb-field-label">Persons ({personCount})</p>
                    {reviewPersonNames.length > 0 ? (
                      <ul className="mt-2 max-h-28 space-y-1 overflow-y-auto text-sm text-(--dash-fg)">
                        {reviewPersonNames.map((name, index) => (
                          <li key={`${name}-${index}`} className="truncate">
                            {name}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-sm text-(--dash-fg-muted)">
                        No person added yet.
                      </p>
                    )}
                  </div>

                  <div className="kyb-list-card p-3">
                    <p className="kyb-field-label">Documents ({documentCount})</p>
                    {reviewDocumentLabels.length > 0 ? (
                      <ul className="mt-2 max-h-28 space-y-1 overflow-y-auto text-sm text-(--dash-fg)">
                        {reviewDocumentLabels.map((label, index) => (
                          <li key={`${label}-${index}`} className="truncate">
                            {label}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-sm text-(--dash-fg-muted)">
                        No document added yet.
                      </p>
                    )}
                  </div>
                </div>

                {isKycOrKybRejected ? (
                  <div className="mt-4 rounded-[10px] border border-rose-400/50 bg-rose-50 p-3 text-sm text-rose-800">
                    Your KYC submission was rejected. Review your information below
                    and submit again when ready.
                  </div>
                ) : null}

                {isPendingVerification ? (
                  <div className="mt-4 rounded-[10px] border border-(--dash-border) bg-(--dash-surface-2) p-3 text-sm text-(--dash-fg)">
                    Pending verification. Your KYC submission is under review.
                  </div>
                ) : null}

                {submitError ? (
                  <p className="mt-3 text-sm text-rose-600">{submitError}</p>
                ) : null}

                {renderStepActions()}
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </Dialog>
    {documentViewer
      ? createPortal(
          <div className="kyc-document-viewer" role="presentation">
            <button
              type="button"
              className="kyc-document-viewer-scrim"
              aria-label="Close document preview"
              onClick={() => setDocumentViewer(null)}
            />
            <article
              role="dialog"
              aria-modal="true"
              aria-labelledby="kyc-document-viewer-title"
              className="kyc-document-viewer-panel"
            >
              <header className="kyc-document-viewer-head">
                <h2 id="kyc-document-viewer-title" className="kyc-document-viewer-title">
                  {documentViewer.title}
                </h2>
                <Button
                  type="button"
                  variant="ghost"
                  className="dialog-surface-close"
                  onClick={() => setDocumentViewer(null)}
                >
                  <span className="sr-only">Close</span>
                  <svg
                    viewBox="0 0 20 20"
                    className="block h-4 w-4 shrink-0 fill-current"
                    aria-hidden="true"
                  >
                    <path d="M5.22 5.22a.75.75 0 0 1 1.06 0L10 8.94l3.72-3.72a.75.75 0 1 1 1.06 1.06L11.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06L10 11.06l-3.72 3.72a.75.75 0 1 1-1.06-1.06L8.94 10 5.22 6.28a.75.75 0 0 1 0-1.06Z" />
                  </svg>
                </Button>
              </header>
              <div className="kyc-document-viewer-body">
                {documentViewer.kind === 'image' ? (
                  <img
                    src={documentViewer.url}
                    alt={documentViewer.title}
                    className="kyc-document-viewer-image"
                  />
                ) : (
                  <iframe
                    src={documentViewer.url}
                    title={documentViewer.title}
                    className="kyc-document-viewer-frame"
                  />
                )}
              </div>
            </article>
          </div>,
          document.body,
        )
      : null}
    </>
  )
}
