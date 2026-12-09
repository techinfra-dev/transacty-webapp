import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { usePortalEnvironmentStore } from '../../../store/portalEnvironmentStore.ts'
import { useBalanceQuery } from './useBalanceQuery.ts'
import { useMarketsQuery } from './useMarketsQuery.ts'
import { getActivatedWallets, getWalletMarket } from '../utils/balanceWalletUtils.ts'
import { useCreatePayoutMutation } from './usePayoutMutations.ts'
import {
  useApproveEurPayoutMutation,
  useCreateEurPayoutMutation,
  useEurPayoutInstanceQuery,
} from './useEurPayoutMutations.ts'
import { useCreateBrPayoutMutation } from './useBrPayoutMutations.ts'
import {
  useCreateCpgPayoutMutation,
  useCpgPayoutRequestQuery,
} from './useCpgPayoutMutations.ts'
import {
  useCreateNgnPayoutMutation,
  useNgnPayoutQuery,
} from './useNgnPayoutMutations.ts'
import {
  useCreateCadPayoutMutation,
  useCadPayoutQuery,
} from './useCadPayoutMutations.ts'
import {
  useCreateKePayoutMutation,
  useKePayoutQuery,
} from './useKePayoutMutations.ts'
import {
  useCreateKeStablecoinPayoutMutation,
  useKeStablecoinPayoutQuery,
} from './useKeStablecoinPayoutMutations.ts'
import {
  useCreateNuvionPayoutMutation,
  useNuvionPayoutQuery,
} from './useNuvionPayoutMutations.ts'
import { useNuvionEntityQuery } from './useNuvionEntity.ts'
import {
  createPayoutPayloadSchema,
  type BeneficiaryAccountInfo,
  type CardHolderInfo,
  type CreatePayoutPayload,
  type CreatePayoutResponse,
} from '../services/payoutsSchemas.ts'
import {
  createEurPayoutPayloadSchema,
  type EurPayoutInstance,
  type EurPayoutUserDetails,
} from '../services/eurPayoutSchemas.ts'
import type { EurPayoutFormPayload } from '../services/eurPayoutFormTypes.ts'
import type { CpgPayoutFormPayload } from '../services/cpgPayoutFormTypes.ts'
import {
  createCpgPayoutPayloadSchema,
  type CpgPayoutInstance,
} from '../services/cpgPayoutSchemas.ts'
import type { PayoutFormPayload } from '../services/payoutFormTypes.ts'
import type { BrPayoutFormPayload } from '../services/brPayoutFormTypes.ts'
import {
  createBrPayoutPayloadSchema,
  type BrPayoutResponse,
} from '../services/brPayoutSchemas.ts'
import {
  createNgnPayoutPayloadSchema,
  type NgnPayoutFormPayload,
  type NgnPayoutInstance,
} from '../services/ngnPayoutSchemas.ts'
import {
  createCadPayoutPayloadSchema,
  type CadPayoutFormPayload,
  type CadPayoutInstance,
} from '../services/cadPayoutSchemas.ts'
import {
  createKePayoutPayloadSchema,
  type KePayoutFormPayload,
  type KePayoutInstance,
} from '../services/kePayoutSchemas.ts'
import {
  buildNuvionDestinationFromForm,
  createNuvionPayoutPayloadSchema,
  initialNuvionPayoutPayload,
  type NuvionPayoutFormPayload,
  type NuvionPayoutInstance,
} from '../services/nuvionPayoutSchemas.ts'
import {
  checkStablecoinAddress,
  KE_STABLECOIN_QUOTE_QUERY_KEY,
  defaultChainForStablecoin,
  type KeStablecoinPayoutInstance,
  type KeStablecoinQuote,
} from '../services/keStablecoinPayoutSchemas.ts'
import {
  isNuvionEntityApproved,
  isNuvionPayoutCurrency,
  type NuvionPayoutCurrency,
} from '../utils/nuvionMarket.ts'
import {
  NIGERIA_LIVE_ONLY_COPY,
  NIGERIA_LIVE_ONLY_ENVIRONMENT,
  isNigeriaWallet,
} from '../utils/nigeriaMarket.ts'
import {
  CANADA_LIVE_ONLY_COPY,
  CANADA_LIVE_ONLY_ENVIRONMENT,
} from '../utils/canadaMarket.ts'
import {
  KENYA_LIVE_ONLY_COPY,
  KENYA_LIVE_ONLY_ENVIRONMENT,
  isValidKenyaMsisdn,
  normalizeKenyaMsisdn,
} from '../utils/kenyaMarket.ts'
import { useCreateVnPayoutMutation } from './useVnPayoutMutations.ts'
import {
  createVnPayoutPayloadSchema,
  type VnPayoutFormPayload,
  type VnPayoutInstance,
} from '../services/vnPayoutSchemas.ts'
import {
  VIETNAM_PAYOUT_ORG,
  isValidVietnamMsisdn,
  normalizeVietnamMsisdn,
} from '../utils/vietnamMarket.ts'
import { getNgnVirtualAccount } from '../services/ngnVirtualAccountService.ts'
import { isNgnBvnRequired } from '../services/ngnVirtualAccountSchemas.ts'
import { PayoutPinError } from '../utils/payoutPinErrors.ts'
import {
  NgnBvnRequiredError,
  NgnInsufficientBalanceError,
  NgnPayoutFailedError,
  NgnPayoutUncodedError,
  type NgnPayoutSubmitError,
} from '../utils/ngnPayoutErrors.ts'
import {
  EUR_PAYOUT_FIAT_CURRENCY,
  EUR_PAYOUT_SETTLEMENT_CURRENCY,
  INDIA_PAYOUT_SETTLEMENT_CURRENCY,
  getDefaultMerchantUrl,
  getPayoutRailForWallet,
  getPayoutReturnUrl,
  initialBrPayoutPayload,
  initialCpgPayoutPayload,
  initialEurPayoutPayload,
  initialCadPayoutPayload,
  emptyNuvionPayoutPayload,
  initialKePayoutPayload,
  initialNgnPayoutPayload,
  initialVnPayoutPayload,
  initialPayoutPayload,
  isPayoutSupportedWallet,
  minimumCadPayoutAmount,
  maximumCadPayoutAmount,
  minimumKesPayoutAmount,
  maximumKesPayoutAmount,
  minimumVndPayoutAmount,
  maximumVndPayoutAmount,
  minimumNuvionPayoutAmount,
  maximumNuvionPayoutAmount,
  minimumCpgPayoutAmount,
  minimumEurPayoutAmount,
  minimumNgnPayoutAmount,
  maximumNgnPayoutAmount,
  minimumPayoutAmount,
  minimumPixPayoutAmount,
  maximumPixPayoutAmount,
  type PayoutRail,
} from '../components/payouts/payoutConstants.ts'
import { formatPayoutMoney } from '../components/payouts/payoutFormatters.ts'
import {
  BANGLADESH_RAIL_PAUSE_COPY,
  isBangladeshRailPausedForWallet,
} from '../utils/bangladeshRailPause.ts'
import type { PayoutQueuedApproval } from '../services/payoutCreateResult.ts'

function resolveNuvionPayloadForWallet(
  state: NuvionPayoutFormPayload,
  payoutRail: PayoutRail | null,
  settlementCurrency: string,
): NuvionPayoutFormPayload {
  if (
    payoutRail !== 'nuvion' ||
    !isNuvionPayoutCurrency(settlementCurrency) ||
    state.currency === settlementCurrency
  ) {
    return state
  }
  return {
    ...initialNuvionPayoutPayload(settlementCurrency as NuvionPayoutCurrency),
    amount: state.amount,
    narration: state.narration,
    accountHolderName: state.accountHolderName,
    email: state.email,
    beneficiaryLine1: state.beneficiaryLine1,
    beneficiaryCity: state.beneficiaryCity,
    beneficiaryCountryCode: state.beneficiaryCountryCode,
    relationship: state.relationship,
  }
}

export function usePayoutFlow() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const portalEnvironment = usePortalEnvironmentStore((state) => state.environment)
  const [step, setStep] = useState(1)
  const [clientError, setClientError] = useState<string | null>(null)
  const [ngnSubmitError, setNgnSubmitError] = useState<NgnPayoutSubmitError | null>(
    null,
  )
  const [createdPayout, setCreatedPayout] = useState<CreatePayoutResponse | null>(null)
  const [createdEurPayout, setCreatedEurPayout] = useState<EurPayoutInstance | null>(null)
  const [createdCpgPayout, setCreatedCpgPayout] = useState<CpgPayoutInstance | null>(null)
  const [createdBrPayout, setCreatedBrPayout] = useState<BrPayoutResponse | null>(null)
  const [createdNgnPayout, setCreatedNgnPayout] =
    useState<NgnPayoutInstance | null>(null)
  const [createdCadPayout, setCreatedCadPayout] =
    useState<CadPayoutInstance | null>(null)
  const [createdKePayout, setCreatedKePayout] =
    useState<KePayoutInstance | null>(null)
  const [createdVnPayout, setCreatedVnPayout] =
    useState<VnPayoutInstance | null>(null)
  const [createdNuvionPayout, setCreatedNuvionPayout] =
    useState<NuvionPayoutInstance | null>(null)
  const [createdKeStablecoinPayout, setCreatedKeStablecoinPayout] =
    useState<KeStablecoinPayoutInstance | null>(null)
  const [stablecoinQuote, setStablecoinQuote] =
    useState<KeStablecoinQuote | null>(null)
  const [queuedApproval, setQueuedApproval] =
    useState<PayoutQueuedApproval | null>(null)
  const [approveError, setApproveError] = useState<string | null>(null)
  const [selectedWalletIdState, setSelectedWalletId] = useState<string | null>(null)
  const [payload, setPayload] = useState<PayoutFormPayload>(initialPayoutPayload)
  const [brPayload, setBrPayload] = useState<BrPayoutFormPayload>(initialBrPayoutPayload)
  const [eurPayload, setEurPayload] = useState<EurPayoutFormPayload>(initialEurPayoutPayload)
  const [cpgPayload, setCpgPayload] = useState<CpgPayoutFormPayload>(initialCpgPayoutPayload)
  const [ngnPayload, setNgnPayload] = useState<NgnPayoutFormPayload>(
    initialNgnPayoutPayload,
  )
  const [cadPayload, setCadPayload] = useState<CadPayoutFormPayload>(
    initialCadPayoutPayload,
  )
  const [kePayload, setKePayload] = useState<KePayoutFormPayload>(
    initialKePayoutPayload,
  )
  const [vnPayload, setVnPayload] = useState<VnPayoutFormPayload>(
    initialVnPayoutPayload,
  )
  const [nuvionPayloadState, setNuvionPayloadState] =
    useState<NuvionPayoutFormPayload>(emptyNuvionPayoutPayload)
  const [isLivePayoutConfirmOpen, setIsLivePayoutConfirmOpen] = useState(false)

  const createPayoutMutation = useCreatePayoutMutation()
  const createEurPayoutMutation = useCreateEurPayoutMutation()
  const createCpgPayoutMutation = useCreateCpgPayoutMutation()
  const createBrPayoutMutation = useCreateBrPayoutMutation()
  const createNgnPayoutMutation = useCreateNgnPayoutMutation()
  const createCadPayoutMutation = useCreateCadPayoutMutation()
  const createKePayoutMutation = useCreateKePayoutMutation()
  const createVnPayoutMutation = useCreateVnPayoutMutation()
  const createKeStablecoinPayoutMutation = useCreateKeStablecoinPayoutMutation()
  const createNuvionPayoutMutation = useCreateNuvionPayoutMutation()
  const approveEurPayoutMutation = useApproveEurPayoutMutation()
  const balanceQuery = useBalanceQuery(true)
  const marketsQuery = useMarketsQuery(true)
  const nuvionEntityQuery = useNuvionEntityQuery(true)
  const isNuvionApproved = isNuvionEntityApproved(nuvionEntityQuery.data?.status)

  const wallets = useMemo(
    () => getActivatedWallets(balanceQuery.data),
    [balanceQuery.data],
  )

  const selectedWallet = useMemo(() => {
    if (wallets.length === 0) {
      return null
    }
    if (selectedWalletIdState) {
      const matched = wallets.find((wallet) => wallet.id === selectedWalletIdState)
      if (matched) {
        return matched
      }
    }
    return wallets.find((wallet) => isPayoutSupportedWallet(wallet)) ?? wallets[0]!
  }, [wallets, selectedWalletIdState])

  const selectedWalletId = selectedWallet?.id ?? null

  const payoutRail: PayoutRail | null = selectedWallet
    ? getPayoutRailForWallet(selectedWallet)
    : null

  /** KES bank EFT uses Nuvion while the wallet rail stays `kes` for M-Pesa. */
  const usesNuvionSubmit =
    payoutRail === 'nuvion' ||
    (payoutRail === 'kes' && kePayload.channel === 'bank')

  const settlementCurrency = selectedWallet?.currency.trim().toUpperCase() ?? ''
  const displayCurrency =
    payoutRail === 'eur'
      ? EUR_PAYOUT_FIAT_CURRENCY
      : payoutRail === 'cpg'
        ? INDIA_PAYOUT_SETTLEMENT_CURRENCY
        : settlementCurrency

  const nuvionPayload = useMemo(
    () =>
      resolveNuvionPayloadForWallet(
        nuvionPayloadState,
        payoutRail,
        settlementCurrency,
      ),
    [nuvionPayloadState, payoutRail, settlementCurrency],
  )

  const setNuvionPayload: Dispatch<SetStateAction<NuvionPayoutFormPayload>> =
    useCallback(
      (action) => {
        setNuvionPayloadState((previous) => {
          const base = resolveNuvionPayloadForWallet(
            previous,
            payoutRail,
            settlementCurrency,
          )
          return typeof action === 'function' ? action(base) : action
        })
      },
      [payoutRail, settlementCurrency],
    )

  const isEuropeMarketApproved = useMemo(
    () =>
      marketsQuery.data?.some(
        (market) =>
          market.market === 'europe' && market.entitlementStatus === 'approved',
      ) ?? false,
    [marketsQuery.data],
  )

  const isIndiaMarketApproved = useMemo(
    () =>
      marketsQuery.data?.some(
        (market) =>
          market.market === 'india' && market.entitlementStatus === 'approved',
      ) ?? false,
    [marketsQuery.data],
  )

  const isBrazilMarketApproved = useMemo(
    () =>
      marketsQuery.data?.some(
        (market) =>
          market.market === 'brazil' && market.entitlementStatus === 'approved',
      ) ?? false,
    [marketsQuery.data],
  )

  const isNigeriaMarketApproved = useMemo(
    () =>
      marketsQuery.data?.some(
        (market) =>
          market.market === 'nigeria' && market.entitlementStatus === 'approved',
      ) ?? false,
    [marketsQuery.data],
  )

  const isCanadaMarketApproved = useMemo(
    () =>
      marketsQuery.data?.some(
        (market) =>
          market.market === 'canada' && market.entitlementStatus === 'approved',
      ) ?? false,
    [marketsQuery.data],
  )

  const isVietnamMarketApproved = useMemo(
    () =>
      marketsQuery.data?.some(
        (market) =>
          market.market === 'vietnam' && market.entitlementStatus === 'approved',
      ) ?? false,
    [marketsQuery.data],
  )

  const isKenyaMarketApproved = useMemo(
    () =>
      marketsQuery.data?.some(
        (market) =>
          market.market === 'kenya' && market.entitlementStatus === 'approved',
      ) ?? false,
    [marketsQuery.data],
  )

  const walletBalance = useMemo(() => {
    if (!selectedWallet) {
      return null
    }
    const amount = Number(
      selectedWallet.availableBalance ?? selectedWallet.balance,
    )
    return Number.isFinite(amount) ? amount : 0
  }, [selectedWallet])

  const payoutLimits = selectedWallet?.limits?.payout

  const effectiveMinimumAmount =
    payoutRail === 'eur'
      ? Math.max(minimumEurPayoutAmount, payoutLimits?.min ?? 0)
      : payoutRail === 'cpg'
        ? Math.max(minimumCpgPayoutAmount, payoutLimits?.min ?? 0)
        : payoutRail === 'pix'
          ? Math.max(minimumPixPayoutAmount, payoutLimits?.min ?? 0)
          : payoutRail === 'ngn'
            ? Math.max(minimumNgnPayoutAmount, payoutLimits?.min ?? 0)
            : payoutRail === 'cad'
              ? Math.max(minimumCadPayoutAmount, payoutLimits?.min ?? 0)
              : payoutRail === 'vnd'
                ? Math.max(minimumVndPayoutAmount, payoutLimits?.min ?? 0)
              : payoutRail === 'kes'
                ? Math.max(minimumKesPayoutAmount, payoutLimits?.min ?? 0)
                : payoutRail === 'nuvion'
                  ? Math.max(minimumNuvionPayoutAmount, payoutLimits?.min ?? 0)
                : Math.max(minimumPayoutAmount, payoutLimits?.min ?? 0)

  const effectiveMaximumAmount = useMemo(() => {
    if (payoutRail === 'eur') {
      return payoutLimits?.max
    }
    const limits: number[] = []
    if (payoutLimits?.max) {
      limits.push(payoutLimits.max)
    }
    if (payoutRail === 'pix') {
      limits.push(maximumPixPayoutAmount)
    }
    if (payoutRail === 'ngn') {
      limits.push(maximumNgnPayoutAmount)
    }
    if (payoutRail === 'cad') {
      limits.push(maximumCadPayoutAmount)
    }
    if (payoutRail === 'kes') {
      limits.push(maximumKesPayoutAmount)
    }
    if (payoutRail === 'vnd') {
      limits.push(maximumVndPayoutAmount)
    }
    if (payoutRail === 'nuvion') {
      limits.push(maximumNuvionPayoutAmount)
    }
    if (walletBalance !== null) {
      limits.push(walletBalance)
    }
    return limits.length > 0 ? Math.min(...limits) : undefined
  }, [payoutLimits?.max, payoutRail, walletBalance])

  const activeAmount =
    payoutRail === 'eur'
      ? eurPayload.amount
      : payoutRail === 'cpg'
        ? cpgPayload.amount
        : payoutRail === 'pix'
          ? brPayload.amount
          : payoutRail === 'ngn'
            ? ngnPayload.amount
            : payoutRail === 'cad'
              ? cadPayload.amount
              : payoutRail === 'vnd'
                ? vnPayload.amount
              : payoutRail === 'kes'
                ? kePayload.channel === 'bank'
                  ? nuvionPayload.amount || kePayload.amount
                  : kePayload.amount
                : payoutRail === 'nuvion'
                  ? nuvionPayload.amount
                : payload.amount

  const formattedPreviewAmount = useMemo(
    () =>
      displayCurrency ? formatPayoutMoney(displayCurrency, activeAmount) : '—',
    [activeAmount, displayCurrency],
  )

  const formattedWalletBalance = useMemo(
    () =>
      settlementCurrency && walletBalance !== null
        ? formatPayoutMoney(settlementCurrency, String(walletBalance))
        : '—',
    [settlementCurrency, walletBalance],
  )

  const createdTransactionId =
    createdBrPayout?.transactionId ||
    createdBrPayout?.id ||
    createdBrPayout?.reference ||
    createdCpgPayout?.transactionId ||
    createdNgnPayout?.transactionId ||
    createdCadPayout?.transactionId ||
    createdKePayout?.transactionId ||
    createdVnPayout?.transactionId ||
    createdVnPayout?.id ||
    createdVnPayout?.reference ||
    createdNuvionPayout?.transactionId ||
    createdKeStablecoinPayout?.transactionId ||
    createdEurPayout?.transactionId ||
    createdPayout?.transactionId ||
    createdPayout?.id

  const eurPayoutStatusQuery = useEurPayoutInstanceQuery(
    createdEurPayout?.transactionId,
    step === 5 && payoutRail === 'eur',
  )

  const cpgPayoutStatusQuery = useCpgPayoutRequestQuery(
    createdCpgPayout?.transactionId,
    step === 5 && payoutRail === 'cpg',
  )

  const ngnPayoutStatusQuery = useNgnPayoutQuery(
    createdNgnPayout?.transactionId,
    step === 5 && payoutRail === 'ngn',
  )

  const cadPayoutStatusQuery = useCadPayoutQuery(
    createdCadPayout?.transactionId,
    step === 5 && payoutRail === 'cad',
  )

  const kePayoutStatusQuery = useKePayoutQuery(
    createdKePayout?.transactionId,
    step === 5 && payoutRail === 'kes' && kePayload.channel === 'momo',
  )

  const keStablecoinPayoutStatusQuery = useKeStablecoinPayoutQuery(
    createdKeStablecoinPayout?.transactionId,
    step === 5 && payoutRail === 'kes' && kePayload.channel === 'stablecoin',
  )

  const nuvionPayoutStatusQuery = useNuvionPayoutQuery(
    createdNuvionPayout?.transactionId,
    step === 5 && Boolean(createdNuvionPayout),
  )

  const hasBeneficiaryDetails =
    payoutRail === 'eur'
      ? eurPayload.iban.trim().length > 0
      : payoutRail === 'cpg'
        ? cpgPayload.destinationAddress.trim().length > 0 ||
          cpgPayload.beneficiaryName.trim().length > 0
        : payoutRail === 'pix'
          ? brPayload.benificiaryAccountInfo.number.trim().length > 0 ||
            brPayload.benificiaryAccountInfo.holderName.trim().length > 0
          : payoutRail === 'ngn'
            ? ngnPayload.accountNumber.trim().length > 0 ||
              ngnPayload.accountName.trim().length > 0
            : payoutRail === 'cad'
              ? cadPayload.rail === 'bank'
                ? cadPayload.bank.accountNumber.trim().length > 0 ||
                  cadPayload.bank.accountName.trim().length > 0
                : cadPayload.rail === 'interac_email'
                  ? cadPayload.interac.email.trim().length > 0 ||
                    cadPayload.interac.name.trim().length > 0
                  : cadPayload.bill.billerId.trim().length > 0 ||
                    cadPayload.bill.accountNumber.trim().length > 0
              : payoutRail === 'vnd'
                ? vnPayload.benificiaryAccountInfo.number.trim().length > 0 ||
                  vnPayload.benificiaryAccountInfo.holderName.trim().length > 0
              : payoutRail === 'kes'
                ? kePayload.channel === 'bank'
                  ? nuvionPayload.accountHolderName.trim().length > 0 ||
                    nuvionPayload.accountNumber.trim().length > 0
                  : kePayload.channel === 'stablecoin'
                    ? kePayload.recipientAddress.trim().length > 0 ||
                      kePayload.accountName.trim().length > 0
                    : kePayload.accountNumber.trim().length > 0 ||
                      kePayload.accountName.trim().length > 0
                : payoutRail === 'nuvion'
                  ? nuvionPayload.accountHolderName.trim().length > 0 ||
                    Boolean(nuvionPayload.destinationType)
              : payload.benificiaryAccountInfo.number.trim().length > 0 ||
                payload.benificiaryAccountInfo.holderName.trim().length > 0

  const hasSenderDetails =
    payoutRail === 'eur'
      ? eurPayload.userDetails.firstName.trim().length > 0 ||
        eurPayload.userDetails.lastName.trim().length > 0
      : payoutRail === 'cpg'
        ? cpgPayload.networkSymbol.trim().length > 0 &&
          cpgPayload.destinationAddress.trim().length > 0 &&
          cpgPayload.beneficiaryName.trim().length > 0
        : payoutRail === 'pix'
          ? brPayload.cardHolderInfo.firstName.trim().length > 0 ||
            brPayload.cardHolderInfo.lastName.trim().length > 0
          : payoutRail === 'ngn'
            ? ngnPayload.accountName.trim().length > 0 &&
              ngnPayload.bankName.trim().length > 0
            : payoutRail === 'cad'
              ? cadPayload.rail === 'bank'
                ? cadPayload.bank.accountName.trim().length > 0 &&
                  cadPayload.bank.accountNumber.trim().length > 0
                : cadPayload.rail === 'interac_email'
                  ? cadPayload.interac.email.trim().length > 0 &&
                    cadPayload.interac.name.trim().length > 0
                  : cadPayload.bill.billerId.trim().length > 0 &&
                    cadPayload.bill.accountNumber.trim().length > 0
              : payoutRail === 'vnd'
                ? vnPayload.cardHolderInfo.firstName.trim().length > 0 ||
                  vnPayload.cardHolderInfo.lastName.trim().length > 0
              : payoutRail === 'kes'
                ? kePayload.channel === 'bank'
                  ? nuvionPayload.accountHolderName.trim().length > 0 &&
                    nuvionPayload.narration.trim().length > 0
                  : kePayload.channel === 'stablecoin'
                    ? kePayload.accountName.trim().length > 0 &&
                      checkStablecoinAddress(
                        kePayload.stablecoinCurrency,
                        kePayload.recipientAddress,
                      ).state === 'valid' &&
                      Boolean(stablecoinQuote?.quoteId)
                    : kePayload.accountName.trim().length > 0 &&
                      isValidKenyaMsisdn(kePayload.accountNumber) &&
                      normalizeKenyaMsisdn(kePayload.confirmAccountNumber) ===
                        normalizeKenyaMsisdn(kePayload.accountNumber)
                : payoutRail === 'nuvion'
                  ? nuvionPayload.accountHolderName.trim().length > 0 &&
                    nuvionPayload.narration.trim().length > 0
              : payload.cardHolderInfo.firstName.trim().length > 0 ||
                payload.cardHolderInfo.lastName.trim().length > 0

  function updateBeneficiaryField(
    field: keyof BeneficiaryAccountInfo,
    value: string,
  ) {
    setPayload((previousPayload) => ({
      ...previousPayload,
      benificiaryAccountInfo: {
        ...previousPayload.benificiaryAccountInfo,
        [field]: value,
      },
    }))
  }

  function updateCardHolderField(field: keyof CardHolderInfo, value: string) {
    setPayload((previousPayload) => ({
      ...previousPayload,
      cardHolderInfo: {
        ...previousPayload.cardHolderInfo,
        [field]: value,
      },
    }))
  }

  function updateBrBeneficiaryField(
    field: keyof BeneficiaryAccountInfo,
    value: string,
  ) {
    setBrPayload((previousPayload) => ({
      ...previousPayload,
      benificiaryAccountInfo: {
        ...previousPayload.benificiaryAccountInfo,
        [field]: value,
      },
    }))
  }

  function updateBrCardHolderField(field: keyof CardHolderInfo, value: string) {
    setBrPayload((previousPayload) => ({
      ...previousPayload,
      cardHolderInfo: {
        ...previousPayload.cardHolderInfo,
        [field]: value,
      },
    }))
  }

  function updateEurUserField(field: keyof EurPayoutUserDetails, value: string) {
    setEurPayload((previousPayload) => ({
      ...previousPayload,
      userDetails: {
        ...previousPayload.userDetails,
        [field]: value,
      },
    }))
  }

  /**
   * Takes the wallet explicitly so a click can validate the wallet it just
   * picked, before the selection lands in state.
   */
  function validateWalletStep(wallet = selectedWallet) {
    if (!wallet) {
      return 'Select a merchant wallet to continue.'
    }
    if (isBangladeshRailPausedForWallet(wallet)) {
      return BANGLADESH_RAIL_PAUSE_COPY
    }
    if (!isPayoutSupportedWallet(wallet)) {
      return 'Payouts are available for BRL, NGN, CAD, KES, VND, USD, AED, GHS, TZS, MXN, and USDC wallets only.'
    }
    if (wallet.status.toLowerCase() !== 'active') {
      return 'Selected wallet must be active to send a payout.'
    }
    if (getPayoutRailForWallet(wallet) === 'eur' && !isEuropeMarketApproved) {
      return 'Europe market access must be approved before sending EUR payouts.'
    }
    if (getPayoutRailForWallet(wallet) === 'cpg' && !isIndiaMarketApproved) {
      return 'India market access must be approved before sending USDT payouts.'
    }
    if (getPayoutRailForWallet(wallet) === 'pix' && !isBrazilMarketApproved) {
      return 'Brazil market access must be approved before sending PIX payouts.'
    }
    if (getPayoutRailForWallet(wallet) === 'ngn') {
      if (!isNigeriaMarketApproved) {
        return 'Nigeria market access must be approved before sending NGN payouts.'
      }
      if (portalEnvironment !== NIGERIA_LIVE_ONLY_ENVIRONMENT) {
        return NIGERIA_LIVE_ONLY_COPY
      }
    }
    if (getPayoutRailForWallet(wallet) === 'cad') {
      if (!isCanadaMarketApproved) {
        return 'Canada market access must be approved before sending CAD payouts.'
      }
      if (portalEnvironment !== CANADA_LIVE_ONLY_ENVIRONMENT) {
        return CANADA_LIVE_ONLY_COPY
      }
    }
    if (getPayoutRailForWallet(wallet) === 'kes') {
      if (!isKenyaMarketApproved) {
        return 'Kenya market access must be approved before sending KES payouts.'
      }
      if (portalEnvironment !== KENYA_LIVE_ONLY_ENVIRONMENT) {
        return KENYA_LIVE_ONLY_COPY
      }
    }
    if (
      getPayoutRailForWallet(wallet) === 'vnd' &&
      !isVietnamMarketApproved
    ) {
      return 'Vietnam market access must be approved before sending VND payouts.'
    }
    if (getPayoutRailForWallet(wallet) === 'nuvion' && !isNuvionApproved) {
      return 'Complete and get your business entity approved in Settings → Markets before sending these payouts.'
    }
    if (
      getWalletMarket(wallet) === 'europe' &&
      getPayoutRailForWallet(wallet) !== 'eur'
    ) {
      return `Europe payouts debit your ${EUR_PAYOUT_SETTLEMENT_CURRENCY} wallet and send ${EUR_PAYOUT_FIAT_CURRENCY} to an IBAN.`
    }
    return null
  }

  function validateNuvionBeneficiaryStep() {
    if (!isNuvionApproved) {
      return 'Business entity must be approved before sending these payouts.'
    }
    if (!nuvionPayload.destinationType) {
      return 'Select a destination type.'
    }
    if (!nuvionPayload.narration.trim()) {
      return 'Enter a narration for this payout.'
    }
    const destination = buildNuvionDestinationFromForm(nuvionPayload)
    if (!destination) {
      return 'Complete the destination fields.'
    }
    const parsed = createNuvionPayoutPayloadSchema.safeParse({
      environment: portalEnvironment,
      amount: (nuvionPayload.amount || activeAmount).trim() || '1.00',
      narration: nuvionPayload.narration.trim(),
      destination,
      beneficiary: {
        accountHolderName: nuvionPayload.accountHolderName.trim(),
        email: nuvionPayload.email.trim(),
        address: {
          line1: nuvionPayload.beneficiaryLine1.trim(),
          city: nuvionPayload.beneficiaryCity.trim(),
          countryCode: nuvionPayload.beneficiaryCountryCode.trim(),
        },
        relationship: nuvionPayload.relationship,
      },
    })
    if (!parsed.success) {
      return (
        parsed.error.issues[0]?.message ||
        'Complete all beneficiary fields.'
      )
    }
    return null
  }

  function validateAmountStep() {
    if (!displayCurrency) {
      return 'Select a wallet before entering the payout amount.'
    }

    const amountText = activeAmount.trim()
    if (!/^\d+(\.\d{1,2})?$/.test(amountText)) {
      return 'Enter a valid amount (up to 2 decimal places).'
    }
    const amountNumber = Number(amountText)
    if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
      return 'Amount must be greater than 0.'
    }
    if (walletBalance !== null && walletBalance <= 0) {
      return `Your ${displayCurrency} wallet has no available balance.`
    }
    if (amountNumber < effectiveMinimumAmount) {
      return `Amount must be at least ${formatPayoutMoney(
        displayCurrency,
        String(effectiveMinimumAmount),
      )}.`
    }
    if (walletBalance !== null && amountNumber > walletBalance) {
      return `Amount cannot exceed your available balance of ${formatPayoutMoney(
        displayCurrency,
        String(walletBalance),
      )}.`
    }
    if (
      effectiveMaximumAmount !== undefined &&
      amountNumber > effectiveMaximumAmount
    ) {
      return `Amount cannot exceed ${formatPayoutMoney(
        displayCurrency,
        String(effectiveMaximumAmount),
      )}.`
    }
    return null
  }

  function validateBeneficiaryStep() {
    if (payoutRail === 'eur') {
      const normalizedIban = eurPayload.iban.replace(/\s+/g, '').toUpperCase()
      if (normalizedIban.length < 15) {
        return 'Enter a valid beneficiary IBAN.'
      }
      return null
    }

    if (payoutRail === 'cpg') {
      if (!cpgPayload.networkSymbol.trim()) {
        return 'Select a blockchain network.'
      }
      if (cpgPayload.destinationAddress.trim().length === 0) {
        return 'Enter the beneficiary wallet address.'
      }
      if (cpgPayload.beneficiaryName.trim().length === 0) {
        return 'Enter the beneficiary name.'
      }
      return null
    }

    if (payoutRail === 'ngn') {
      if (!ngnPayload.bankCode.trim()) {
        return 'Select the beneficiary bank.'
      }
      if (!/^\d{10}$/.test(ngnPayload.accountNumber.trim())) {
        return 'Enter the 10-digit beneficiary account number.'
      }
      if (ngnPayload.confirmAccountNumber.trim() !== ngnPayload.accountNumber.trim()) {
        return 'Account number and confirmation do not match'
      }
      if (!ngnPayload.accountName.trim()) {
        return 'Verify the account to confirm the recipient name before continuing.'
      }
      return null
    }

    if (payoutRail === 'vnd') {
      const account = vnPayload.benificiaryAccountInfo
      if (!account.holderName.trim()) {
        return 'Enter the account holder name.'
      }
      if (!isValidVietnamMsisdn(account.number)) {
        return 'Enter a valid Vietnamese MoMo number (10 digits starting with 0).'
      }
      if (
        normalizeVietnamMsisdn(vnPayload.confirmAccountNumber) !==
        normalizeVietnamMsisdn(account.number)
      ) {
        return 'Account number and confirmation do not match'
      }
      if (!account.personalId.trim()) {
        return 'Enter the beneficiary national ID.'
      }
      return null
    }

    if (payoutRail === 'kes') {
      if (kePayload.channel === 'bank') {
        return validateNuvionBeneficiaryStep()
      }
      if (kePayload.channel === 'stablecoin') {
        if (!stablecoinQuote?.quoteId) {
          return 'Waiting for the latest rate. Try again in a moment.'
        }
        if (!kePayload.recipientAddress.trim()) {
          return 'Enter the destination wallet address.'
        }
        const addressCheck = checkStablecoinAddress(
          kePayload.stablecoinCurrency,
          kePayload.recipientAddress,
        )
        if (addressCheck.state !== 'valid') {
          return addressCheck.state === 'partial'
            ? `Finish the wallet address (${addressCheck.message})`
            : addressCheck.message
        }
        if (!kePayload.accountName.trim()) {
          return 'Enter the beneficiary name.'
        }
        return null
      }
      if (!kePayload.accountName.trim()) {
        return 'Enter the recipient name.'
      }
      if (!isValidKenyaMsisdn(kePayload.accountNumber)) {
        return 'Enter a valid Kenyan M-Pesa number (2547… or 07…).'
      }
      if (
        normalizeKenyaMsisdn(kePayload.confirmAccountNumber) !==
        normalizeKenyaMsisdn(kePayload.accountNumber)
      ) {
        return 'M-Pesa number and confirmation do not match.'
      }
      return null
    }

    if (payoutRail === 'nuvion') {
      return validateNuvionBeneficiaryStep()
    }

    if (payoutRail === 'cad') {
      if (cadPayload.rail === 'bank') {
        if (!cadPayload.bank.institutionIdentifier.trim()) {
          return 'Select the beneficiary bank.'
        }
        if (!/^\d{3}$/.test(cadPayload.bank.institutionNumber.trim())) {
          return 'Institution number must be 3 digits.'
        }
        if (!/^\d{5}$/.test(cadPayload.bank.transitNumber.trim())) {
          return 'Transit number must be 5 digits.'
        }
        if (!/^\d{5,12}$/.test(cadPayload.bank.accountNumber.trim())) {
          return 'Enter a valid Canadian account number.'
        }
        if (!cadPayload.bank.accountName.trim()) {
          return 'Enter the account name before continuing.'
        }
        return null
      }
      if (cadPayload.rail === 'interac_email') {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cadPayload.interac.email.trim())) {
          return 'Enter a valid Interac recipient email.'
        }
        if (!cadPayload.interac.name.trim()) {
          return 'Enter the Interac recipient name.'
        }
        if (!cadPayload.interac.securityQuestion.trim()) {
          return 'Enter a security question for this Interac payout.'
        }
        if (!cadPayload.interac.securityAnswer.trim()) {
          return 'Enter a security answer for this Interac payout.'
        }
        return null
      }
      if (!cadPayload.bill.billerId.trim()) {
        return 'Search and select a biller before continuing.'
      }
      if (!cadPayload.bill.accountNumber.trim()) {
        return 'Enter the biller account number.'
      }
      return null
    }

    if (payoutRail === 'pix') {
      const beneficiary = brPayload.benificiaryAccountInfo
      if (
        beneficiary.number.trim().length === 0 ||
        beneficiary.holderName.trim().length === 0 ||
        beneficiary.orgName.trim().length === 0 ||
        beneficiary.orgCode.trim().length === 0 ||
        beneficiary.orgId.trim().length === 0
      ) {
        return 'Complete all PIX recipient and institution fields to continue.'
      }
      if (brPayload.confirmAccountNumber.trim() !== beneficiary.number.trim()) {
        return 'Account number and confirmation do not match'
      }
      return null
    }

    const beneficiary = payload.benificiaryAccountInfo
    if (
      beneficiary.number.trim().length === 0 ||
      beneficiary.holderName.trim().length === 0 ||
      beneficiary.orgName.trim().length === 0 ||
      beneficiary.orgCode.trim().length === 0 ||
      beneficiary.orgId.trim().length === 0
    ) {
      return 'Complete all beneficiary account fields to continue.'
    }
    if (payload.confirmAccountNumber.trim() !== beneficiary.number.trim()) {
      return 'Account number and confirmation do not match'
    }
    return null
  }

  function validateSenderStep() {
    if (payoutRail === 'cpg') {
      return null
    }

    // Nigeria, Canada, Kenya, and Nuvion step 4 is a review — no extra fields.
    if (
      payoutRail === 'ngn' ||
      payoutRail === 'cad' ||
      payoutRail === 'kes' ||
      payoutRail === 'nuvion'
    ) {
      return validateBeneficiaryStep()
    }

    if (payoutRail === 'eur') {
      const user = eurPayload.userDetails
      if (
        user.firstName.trim().length === 0 ||
        user.lastName.trim().length === 0 ||
        user.country.trim().length === 0 ||
        user.dob.trim().length === 0
      ) {
        return 'Complete all beneficiary identity fields to continue.'
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email.trim())) {
        return 'Enter a valid beneficiary email address.'
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(user.dob.trim())) {
        return 'Date of birth must use YYYY-MM-DD format.'
      }
      return null
    }

    const cardHolder =
      payoutRail === 'pix' ? brPayload.cardHolderInfo : payload.cardHolderInfo
    if (
      cardHolder.firstName.trim().length === 0 ||
      cardHolder.lastName.trim().length === 0 ||
      cardHolder.phone.trim().length === 0
    ) {
      return 'Complete all sender identity fields to continue.'
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cardHolder.email.trim())) {
      return 'Enter a valid sender email address.'
    }
    return null
  }

  function validateCurrentStep() {
    if (step === 1) {
      return validateWalletStep()
    }
    if (step === 2) {
      return validateAmountStep()
    }
    if (step === 3) {
      return validateBeneficiaryStep()
    }
    return validateSenderStep()
  }

  function navigateToNgnVirtualAccount() {
    const ngnWallet =
      selectedWallet && isNigeriaWallet(selectedWallet)
        ? selectedWallet
        : wallets.find((wallet) => isNigeriaWallet(wallet))
    if (!ngnWallet) {
      return false
    }
    createNgnPayoutMutation.reset()
    void navigate({
      to: '/dashboard/wallets/$walletId',
      params: { walletId: ngnWallet.id },
      search: { va: 'bvn' },
    })
    return true
  }

  async function routeUncodedFailureToBvnIfNeeded() {
    try {
      const account = await getNgnVirtualAccount()
      return isNgnBvnRequired(account) ? navigateToNgnVirtualAccount() : false
    } catch {
      return false
    }
  }

  function handleCreatePayout() {
    if (isSubmitting) {
      return
    }
    setClientError(null)
    setNgnSubmitError(null)
    const validationError = validateCurrentStep()
    if (validationError) {
      setClientError(validationError)
      return
    }

    if (portalEnvironment === 'live') {
      setIsLivePayoutConfirmOpen(true)
      return
    }

    void executeCreatePayout()
  }

  async function executeCreatePayout() {
    if (isSubmitting) {
      return
    }
    setIsLivePayoutConfirmOpen(false)
    setApproveError(null)
    setNgnSubmitError(null)

    if (payoutRail === 'eur') {
      const beneficiaryName =
        `${eurPayload.userDetails.firstName.trim()} ${eurPayload.userDetails.lastName.trim()}`.trim()
      const normalizedPayload = {
        environment: portalEnvironment,
        amount: eurPayload.amount.trim(),
        currencySymbol: 'EUR' as const,
        returnUrl: getPayoutReturnUrl(),
        merchantUrl: getDefaultMerchantUrl(),
        userDetails: {
          firstName: eurPayload.userDetails.firstName.trim(),
          lastName: eurPayload.userDetails.lastName.trim(),
          email: eurPayload.userDetails.email.trim(),
          country: eurPayload.userDetails.country.trim(),
          dob: eurPayload.userDetails.dob.trim(),
        },
        payeeDetails: {
          iban: eurPayload.iban,
          name: beneficiaryName || undefined,
          country: eurPayload.userDetails.country.trim() || undefined,
        },
        autoMerchantApproval: eurPayload.autoMerchantApproval,
      }

      const parsedPayload = createEurPayoutPayloadSchema.safeParse(normalizedPayload)
      if (!parsedPayload.success) {
        setClientError(
          parsedPayload.error.issues[0]?.message || 'Invalid EUR payout request.',
        )
        return
      }

      try {
        const response = await createEurPayoutMutation.mutateAsync(parsedPayload.data)
        if (response.kind === 'queued') {
          setQueuedApproval(response.approval)
        } else {
          setCreatedEurPayout(response.payout)
        }
        setStep(5)
      } catch {
        // API error is surfaced via mutation state.
      }
      return
    }

    if (payoutRail === 'cpg') {
      const normalizedPayload = {
        environment: portalEnvironment,
        amount: cpgPayload.amount.trim(),
        settledCurrency: 'USDT' as const,
        networkSymbol: cpgPayload.networkSymbol.trim(),
        address: cpgPayload.destinationAddress.trim(),
        beneficiaryDetails: {
          beneficiaryName: cpgPayload.beneficiaryName.trim(),
        },
      }

      const parsedPayload = createCpgPayoutPayloadSchema.safeParse(normalizedPayload)
      if (!parsedPayload.success) {
        setClientError(
          parsedPayload.error.issues[0]?.message || 'Invalid USDT payout request.',
        )
        return
      }

      try {
        const response = await createCpgPayoutMutation.mutateAsync(parsedPayload.data)
        if (response.kind === 'queued') {
          setQueuedApproval(response.approval)
        } else {
          setCreatedCpgPayout(response.payout)
        }
        setStep(5)
      } catch {
        // API error is surfaced via mutation state.
      }
      return
    }

    if (payoutRail === 'ngn') {
      const normalizedPayload = {
        // Nigeria has no sandbox — the API rejects environment: "test".
        environment: NIGERIA_LIVE_ONLY_ENVIRONMENT,
        amount: ngnPayload.amount.trim(),
        merchantReference: ngnPayload.merchantReference.trim() || undefined,
        description: ngnPayload.description.trim() || undefined,
        beneficiary: {
          accountNumber: ngnPayload.accountNumber.trim(),
          bankCode: ngnPayload.bankCode.trim(),
          accountName: ngnPayload.accountName.trim(),
          bankName: ngnPayload.bankName.trim(),
        },
        confirmAccountNumber: ngnPayload.confirmAccountNumber.trim(),
      }

      const parsedPayload = createNgnPayoutPayloadSchema.safeParse(normalizedPayload)
      if (!parsedPayload.success) {
        setClientError(
          parsedPayload.error.issues[0]?.message || 'Invalid NGN payout request.',
        )
        return
      }

      try {
        const response = await createNgnPayoutMutation.mutateAsync(parsedPayload.data)
        if (response.kind === 'queued') {
          setQueuedApproval(response.approval)
        } else {
          setCreatedNgnPayout(response.payout)
        }
        setStep(5)
      } catch (error) {
        if (error instanceof PayoutPinError) {
          return
        }
        if (error instanceof NgnBvnRequiredError) {
          if (!navigateToNgnVirtualAccount()) {
            setClientError(error.message)
          }
          return
        }
        if (error instanceof NgnInsufficientBalanceError) {
          createNgnPayoutMutation.reset()
          setNgnSubmitError({
            code: 'insufficient_balance',
            formattedBalance: formattedWalletBalance,
          })
          setStep(2)
          return
        }
        if (error instanceof NgnPayoutFailedError) {
          createNgnPayoutMutation.reset()
          setNgnSubmitError({ code: 'payout_failed' })
          return
        }
        if (error instanceof NgnPayoutUncodedError) {
          if (await routeUncodedFailureToBvnIfNeeded()) {
            return
          }
        }
      }
      return
    }

    if (usesNuvionSubmit) {
      const amountForSubmit =
        payoutRail === 'kes'
          ? (nuvionPayload.amount.trim() || kePayload.amount.trim())
          : nuvionPayload.amount.trim()
      const destination = buildNuvionDestinationFromForm({
        ...nuvionPayload,
        amount: amountForSubmit,
        currency:
          payoutRail === 'kes'
            ? 'KES'
            : (nuvionPayload.currency as NuvionPayoutCurrency | ''),
        destinationType:
          payoutRail === 'kes' ? 'kes_bank' : nuvionPayload.destinationType,
      })
      if (!destination) {
        setClientError('Complete the destination fields.')
        return
      }
      const parsedPayload = createNuvionPayoutPayloadSchema.safeParse({
        environment: portalEnvironment,
        amount: amountForSubmit,
        narration: nuvionPayload.narration.trim(),
        destination,
        beneficiary: {
          accountHolderName: nuvionPayload.accountHolderName.trim(),
          email: nuvionPayload.email.trim(),
          address: {
            line1: nuvionPayload.beneficiaryLine1.trim(),
            city: nuvionPayload.beneficiaryCity.trim(),
            countryCode: nuvionPayload.beneficiaryCountryCode.trim(),
          },
          relationship: nuvionPayload.relationship,
        },
      })
      if (!parsedPayload.success) {
        setClientError(
          parsedPayload.error.issues[0]?.message ||
            'Invalid payout request.',
        )
        return
      }

      try {
        const response = await createNuvionPayoutMutation.mutateAsync(
          parsedPayload.data,
        )
        if (response.kind === 'queued') {
          setQueuedApproval(response.approval)
        } else {
          setCreatedNuvionPayout(response.payout)
        }
        setStep(5)
      } catch (error) {
        if (error instanceof PayoutPinError) {
          return
        }
      }
      return
    }

    if (payoutRail === 'vnd') {
      const account = vnPayload.benificiaryAccountInfo
      const parsedPayload = createVnPayoutPayloadSchema.safeParse({
        environment: portalEnvironment,
        amount: vnPayload.amount.trim(),
        benificiaryAccountInfo: {
          number: normalizeVietnamMsisdn(account.number),
          holderName: account.holderName.trim(),
          personalId: account.personalId.trim(),
          // MoMo is the only destination for now; bank accounts come later.
          ...VIETNAM_PAYOUT_ORG,
        },
        confirmAccountNumber: normalizeVietnamMsisdn(
          vnPayload.confirmAccountNumber,
        ),
        cardHolderInfo: {
          firstName: vnPayload.cardHolderInfo.firstName.trim(),
          lastName: vnPayload.cardHolderInfo.lastName.trim(),
          email: vnPayload.cardHolderInfo.email.trim(),
          phone: vnPayload.cardHolderInfo.phone.trim(),
        },
      })
      if (!parsedPayload.success) {
        setClientError(
          parsedPayload.error.issues[0]?.message || 'Invalid VND payout request.',
        )
        return
      }

      try {
        const response = await createVnPayoutMutation.mutateAsync(
          parsedPayload.data,
        )
        if (response.kind === 'queued') {
          setQueuedApproval(response.approval)
        } else {
          setCreatedVnPayout(response.payout)
        }
        setStep(5)
      } catch (error) {
        if (error instanceof PayoutPinError) {
          return
        }
      }
      return
    }

    if (payoutRail === 'kes' && kePayload.channel === 'stablecoin') {
      if (!stablecoinQuote?.quoteId) {
        setClientError('Get a fresh quote before confirming this payout.')
        return
      }
      // Chain is fixed per coin: USDT → tron, USDC → ethereum.
      const chain = defaultChainForStablecoin(kePayload.stablecoinCurrency)
      try {
        const response = await createKeStablecoinPayoutMutation.mutateAsync({
          quoteId: stablecoinQuote.quoteId,
          destination: {
            currency: kePayload.stablecoinCurrency,
            recipientAddress: kePayload.recipientAddress.trim(),
            chain,
          },
          beneficiary: {
            accountHolderName: kePayload.accountName.trim(),
          },
          narration: kePayload.description.trim() || undefined,
        })
        setCreatedKeStablecoinPayout(response)
        // A quote is single-use: never offer it again for a later payout.
        queryClient.removeQueries({ queryKey: KE_STABLECOIN_QUOTE_QUERY_KEY })
        setStep(5)
      } catch (error) {
        if (error instanceof PayoutPinError) {
          return
        }
        // Nothing was debited (400 quote expired/used or below the minimum after
        // fees, 503 fee not confirmed). Drop the quote and fetch a fresh one; the
        // quote card on this step shows it automatically.
        setStablecoinQuote(null)
        void queryClient.resetQueries({ queryKey: KE_STABLECOIN_QUOTE_QUERY_KEY })
        setClientError(
          error instanceof Error
            ? error.message
            : 'Unable to confirm the stablecoin payout. A fresh rate is loading; try again.',
        )
      }
      return
    }

    if (payoutRail === 'kes') {
      const parsedPayload = createKePayoutPayloadSchema.safeParse({
        environment: KENYA_LIVE_ONLY_ENVIRONMENT,
        amount: kePayload.amount.trim(),
        accountNumber: kePayload.accountNumber.trim(),
        accountName: kePayload.accountName.trim(),
        confirmAccountNumber: kePayload.confirmAccountNumber.trim(),
        description: kePayload.description.trim() || undefined,
        merchantReference: kePayload.merchantReference.trim() || undefined,
      })
      if (!parsedPayload.success) {
        setClientError(
          parsedPayload.error.issues[0]?.message || 'Invalid KES payout request.',
        )
        return
      }

      try {
        const response = await createKePayoutMutation.mutateAsync(parsedPayload.data)
        if (response.kind === 'queued') {
          setQueuedApproval(response.approval)
        } else {
          setCreatedKePayout(response.payout)
        }
        setStep(5)
      } catch (error) {
        if (error instanceof PayoutPinError) {
          return
        }
      }
      return
    }

    if (payoutRail === 'cad') {
      const sharedCadFields = {
        environment: CANADA_LIVE_ONLY_ENVIRONMENT,
        amount: cadPayload.amount.trim(),
        merchantReference: cadPayload.merchantReference.trim() || undefined,
        description: cadPayload.description.trim() || undefined,
      }
      const normalizedPayload =
        cadPayload.rail === 'bank'
          ? {
              ...sharedCadFields,
              rail: 'bank' as const,
              bank: {
                institutionNumber: cadPayload.bank.institutionNumber.trim(),
                transitNumber: cadPayload.bank.transitNumber.trim(),
                accountNumber: cadPayload.bank.accountNumber.trim(),
                accountName: cadPayload.bank.accountName.trim(),
              },
            }
          : cadPayload.rail === 'interac_email'
            ? {
                ...sharedCadFields,
                rail: 'interac_email' as const,
                interac: {
                  email: cadPayload.interac.email.trim(),
                  name: cadPayload.interac.name.trim(),
                  securityQuestion: cadPayload.interac.securityQuestion.trim(),
                  securityAnswer: cadPayload.interac.securityAnswer.trim(),
                },
              }
            : {
                ...sharedCadFields,
                rail: 'bill' as const,
                bill: {
                  billerId: cadPayload.bill.billerId.trim(),
                  accountNumber: cadPayload.bill.accountNumber.trim(),
                },
              }

      const parsedPayload = createCadPayoutPayloadSchema.safeParse(normalizedPayload)
      if (!parsedPayload.success) {
        setClientError(
          parsedPayload.error.issues[0]?.message || 'Invalid CAD payout request.',
        )
        return
      }

      try {
        const response = await createCadPayoutMutation.mutateAsync(parsedPayload.data)
        if (response.kind === 'queued') {
          setQueuedApproval(response.approval)
        } else {
          setCreatedCadPayout(response.payout)
        }
        setStep(5)
      } catch (error) {
        if (error instanceof PayoutPinError) {
          return
        }
      }
      return
    }

    if (payoutRail === 'pix') {
      const normalizedPayload = {
        environment: portalEnvironment,
        amount: brPayload.amount.trim(),
        benificiaryAccountInfo: {
          number: brPayload.benificiaryAccountInfo.number.trim(),
          holderName: brPayload.benificiaryAccountInfo.holderName.trim(),
          orgName: brPayload.benificiaryAccountInfo.orgName.trim(),
          orgCode: brPayload.benificiaryAccountInfo.orgCode.trim(),
          orgId: brPayload.benificiaryAccountInfo.orgId.trim(),
        },
        confirmAccountNumber: brPayload.confirmAccountNumber.trim(),
        cardHolderInfo: {
          firstName: brPayload.cardHolderInfo.firstName.trim(),
          lastName: brPayload.cardHolderInfo.lastName.trim(),
          email: brPayload.cardHolderInfo.email.trim(),
          phone: brPayload.cardHolderInfo.phone.trim(),
        },
      }

      const parsedPayload = createBrPayoutPayloadSchema.safeParse(normalizedPayload)
      if (!parsedPayload.success) {
        setClientError(
          parsedPayload.error.issues[0]?.message || 'Invalid Brazil PIX payout request.',
        )
        return
      }

      try {
        const response = await createBrPayoutMutation.mutateAsync(parsedPayload.data)
        if (response.kind === 'queued') {
          setQueuedApproval(response.approval)
        } else {
          setCreatedBrPayout(response.payout)
        }
        setStep(5)
      } catch {
        // API error is surfaced via mutation state.
      }
      return
    }

    const normalizedPayload: CreatePayoutPayload = {
      ...payload,
      environment: portalEnvironment,
      amount: payload.amount.trim(),
      benificiaryAccountInfo: {
        number: payload.benificiaryAccountInfo.number.trim(),
        holderName: payload.benificiaryAccountInfo.holderName.trim(),
        orgName: payload.benificiaryAccountInfo.orgName.trim(),
        orgCode: payload.benificiaryAccountInfo.orgCode.trim(),
        orgId: payload.benificiaryAccountInfo.orgId.trim(),
      },
      confirmAccountNumber: payload.confirmAccountNumber.trim(),
      cardHolderInfo: {
        firstName: payload.cardHolderInfo.firstName.trim(),
        lastName: payload.cardHolderInfo.lastName.trim(),
        email: payload.cardHolderInfo.email.trim(),
        phone: payload.cardHolderInfo.phone.trim(),
      },
    }

    const parsedPayload = createPayoutPayloadSchema.safeParse(normalizedPayload)
    if (!parsedPayload.success) {
      setClientError(parsedPayload.error.issues[0]?.message || 'Invalid payout request.')
      return
    }

    try {
      const response = await createPayoutMutation.mutateAsync(parsedPayload.data)
      if (response.kind === 'queued') {
        setQueuedApproval(response.approval)
      } else {
        setCreatedPayout(response.payout)
      }
      setStep(5)
    } catch {
      // API error is surfaced via mutation state.
    }
  }

  async function handleApproveEurPayout() {
    if (!createdEurPayout?.transactionId) {
      return
    }
    setApproveError(null)
    try {
      await approveEurPayoutMutation.mutateAsync(createdEurPayout.transactionId)
    } catch (error) {
      setApproveError(
        error instanceof Error
          ? error.message
          : 'Unable to approve EUR payout right now.',
      )
    }
  }

  function handleNextStep() {
    const validationError = validateCurrentStep()
    if (validationError) {
      setClientError(validationError)
      return
    }
    setClientError(null)
    setNgnSubmitError(null)
    setStep((previousStep) => Math.min(previousStep + 1, 4))
  }

  /** Picking a usable wallet is unambiguous, so it advances without Continue. */
  function handleSelectWallet(walletId: string) {
    setSelectedWalletId(walletId)
    setClientError(null)
    setNgnSubmitError(null)

    const wallet = wallets?.find((item) => item.id === walletId)
    if (validateWalletStep(wallet) === null) {
      setStep((previousStep) => Math.max(previousStep, 2))
    }
  }

  const isSelectedWalletPayoutSupported = selectedWallet
    ? isPayoutSupportedWallet(selectedWallet) &&
      (getPayoutRailForWallet(selectedWallet) !== 'eur' || isEuropeMarketApproved) &&
      (getPayoutRailForWallet(selectedWallet) !== 'cpg' || isIndiaMarketApproved) &&
      (getPayoutRailForWallet(selectedWallet) !== 'pix' || isBrazilMarketApproved) &&
      (getPayoutRailForWallet(selectedWallet) !== 'ngn' ||
        (isNigeriaMarketApproved &&
          portalEnvironment === NIGERIA_LIVE_ONLY_ENVIRONMENT)) &&
      (getPayoutRailForWallet(selectedWallet) !== 'cad' ||
        (isCanadaMarketApproved &&
          portalEnvironment === CANADA_LIVE_ONLY_ENVIRONMENT)) &&
      (getPayoutRailForWallet(selectedWallet) !== 'kes' ||
        (isKenyaMarketApproved &&
          portalEnvironment === KENYA_LIVE_ONLY_ENVIRONMENT)) &&
      (getPayoutRailForWallet(selectedWallet) !== 'vnd' ||
        isVietnamMarketApproved) &&
      (getPayoutRailForWallet(selectedWallet) !== 'nuvion' || isNuvionApproved)
    : false

  const isAccountConfirmationMatched =
    payoutRail === 'vnd'
      ? vnPayload.confirmAccountNumber.trim().length > 0 &&
        isValidVietnamMsisdn(vnPayload.benificiaryAccountInfo.number) &&
        normalizeVietnamMsisdn(vnPayload.confirmAccountNumber) ===
          normalizeVietnamMsisdn(vnPayload.benificiaryAccountInfo.number)
    : payoutRail === 'ngn'
      ? ngnPayload.confirmAccountNumber.trim().length > 0 &&
        ngnPayload.confirmAccountNumber.trim() ===
          ngnPayload.accountNumber.trim()
      : payoutRail === 'kes'
        ? kePayload.channel === 'bank' || kePayload.channel === 'stablecoin'
          ? true
          : kePayload.confirmAccountNumber.trim().length > 0 &&
            isValidKenyaMsisdn(kePayload.accountNumber) &&
            normalizeKenyaMsisdn(kePayload.confirmAccountNumber) ===
              normalizeKenyaMsisdn(kePayload.accountNumber)
      : payoutRail === 'pix'
        ? brPayload.confirmAccountNumber.trim().length > 0 &&
          brPayload.confirmAccountNumber.trim() ===
            brPayload.benificiaryAccountInfo.number.trim()
        : payoutRail === 'bdt'
          ? payload.confirmAccountNumber.trim().length > 0 &&
            payload.confirmAccountNumber.trim() ===
              payload.benificiaryAccountInfo.number.trim()
          : true

  const isSubmitting =
    createPayoutMutation.isPending ||
    createEurPayoutMutation.isPending ||
    createCpgPayoutMutation.isPending ||
    createBrPayoutMutation.isPending ||
    createNgnPayoutMutation.isPending ||
    createCadPayoutMutation.isPending ||
    createKePayoutMutation.isPending ||
    createVnPayoutMutation.isPending ||
    createKeStablecoinPayoutMutation.isPending ||
    createNuvionPayoutMutation.isPending

  const mutationErrorMessage = usesNuvionSubmit
    ? createNuvionPayoutMutation.isError
      ? createNuvionPayoutMutation.error.message
      : undefined
    : payoutRail === 'kes' && kePayload.channel === 'stablecoin'
      ? createKeStablecoinPayoutMutation.isError
        ? createKeStablecoinPayoutMutation.error.message
        : undefined
    : payoutRail === 'eur'
      ? createEurPayoutMutation.isError
        ? createEurPayoutMutation.error.message
        : undefined
      : payoutRail === 'cpg'
        ? createCpgPayoutMutation.isError
          ? createCpgPayoutMutation.error.message
          : undefined
        : payoutRail === 'pix'
          ? createBrPayoutMutation.isError
            ? createBrPayoutMutation.error.message
            : undefined
          : payoutRail === 'ngn'
            ? ngnSubmitError
              ? undefined
              : createNgnPayoutMutation.isError
                ? createNgnPayoutMutation.error.message
                : undefined
            : payoutRail === 'cad'
              ? createCadPayoutMutation.isError
                ? createCadPayoutMutation.error.message
                : undefined
              : payoutRail === 'vnd'
                ? createVnPayoutMutation.isError
                  ? createVnPayoutMutation.error.message
                  : undefined
              : payoutRail === 'kes'
                ? createKePayoutMutation.isError
                  ? createKePayoutMutation.error.message
                  : undefined
              : createPayoutMutation.isError
                ? createPayoutMutation.error.message
                : undefined

  function handleResetFlow() {
    setStep(1)
    setClientError(null)
    setNgnSubmitError(null)
    setApproveError(null)
    setCreatedPayout(null)
    setCreatedEurPayout(null)
    setCreatedCpgPayout(null)
    setCreatedBrPayout(null)
    setCreatedNgnPayout(null)
    setCreatedCadPayout(null)
    setCreatedKePayout(null)
    setCreatedVnPayout(null)
    setCreatedNuvionPayout(null)
    setCreatedKeStablecoinPayout(null)
    setStablecoinQuote(null)
    queryClient.removeQueries({ queryKey: KE_STABLECOIN_QUOTE_QUERY_KEY })
    setQueuedApproval(null)
    setIsLivePayoutConfirmOpen(false)
    setPayload(initialPayoutPayload)
    setBrPayload(initialBrPayoutPayload)
    setEurPayload(initialEurPayoutPayload)
    setCpgPayload(initialCpgPayoutPayload)
    setNgnPayload(initialNgnPayoutPayload)
    setCadPayload(initialCadPayoutPayload)
    setKePayload(initialKePayoutPayload)
    setVnPayload(initialVnPayoutPayload)
    setNuvionPayload(emptyNuvionPayoutPayload)
    setSelectedWalletId(
      wallets.find((wallet) => isPayoutSupportedWallet(wallet))?.id ??
        wallets[0]?.id ??
        null,
    )
  }

  return {
    step,
    setStep,
    clientError,
    setClientError,
    ngnSubmitError,
    setNgnSubmitError,
    createdPayout,
    createdEurPayout,
    createdCpgPayout,
    createdBrPayout,
    createdNgnPayout,
    createdCadPayout,
    createdKePayout,
    createdVnPayout,
    createdNuvionPayout,
    createdKeStablecoinPayout,
    stablecoinQuote,
    setStablecoinQuote,
    queuedApproval,
    payload,
    setPayload,
    brPayload,
    setBrPayload,
    eurPayload,
    setEurPayload,
    cpgPayload,
    setCpgPayload,
    ngnPayload,
    setNgnPayload,
    cadPayload,
    setCadPayload,
    kePayload,
    setKePayload,
    vnPayload,
    setVnPayload,
    nuvionPayload,
    setNuvionPayload,
    payoutRail,
    usesNuvionSubmit,
    isNuvionApproved,
    displayCurrency,
    createPayoutMutation,
    createEurPayoutMutation,
    createCpgPayoutMutation,
    createBrPayoutMutation,
    createNgnPayoutMutation,
    createCadPayoutMutation,
    createKePayoutMutation,
    createVnPayoutMutation,
    createKeStablecoinPayoutMutation,
    createNuvionPayoutMutation,
    approveEurPayoutMutation,
    eurPayoutStatusQuery,
    cpgPayoutStatusQuery,
    ngnPayoutStatusQuery,
    cadPayoutStatusQuery,
    kePayoutStatusQuery,
    keStablecoinPayoutStatusQuery,
    nuvionPayoutStatusQuery,
    nuvionEntityQuery,
    balanceQuery,
    marketsQuery,
    wallets,
    selectedWalletId,
    setSelectedWalletId,
    selectedWallet,
    payoutLimits,
    settlementCurrency,
    walletBalance,
    formattedWalletBalance,
    effectiveMinimumAmount,
    effectiveMaximumAmount,
    formattedPreviewAmount,
    createdTransactionId,
    hasBeneficiaryDetails,
    hasSenderDetails,
    updateBeneficiaryField,
    updateCardHolderField,
    updateBrBeneficiaryField,
    updateBrCardHolderField,
    updateEurUserField,
    handleCreatePayout,
    executeCreatePayout,
    handleApproveEurPayout,
    approveError,
    isLivePayoutConfirmOpen,
    setIsLivePayoutConfirmOpen,
    handleNextStep,
    handleSelectWallet,
    handleResetFlow,
    portalEnvironment,
    isSelectedWalletPayoutSupported,
    isAccountConfirmationMatched,
    isSubmitting,
    mutationErrorMessage,
  }
}
