import { type FormEvent, useState } from 'react'
import { usePortalEnvironmentStore } from '../../../store/portalEnvironmentStore.ts'
import type { TransferDirection } from '../components/transactions/TransferTransactionDialog.tsx'
import {
  useCreateRefundMutation,
  useCreateTransferMutation,
} from './useTransactionsQueries.ts'

export function useTransferRefundActions() {
  const portalEnvironment = usePortalEnvironmentStore((state) => state.environment)
  const [isTransferDialogOpen, setIsTransferDialogOpen] = useState(false)
  const [isRefundDialogOpen, setIsRefundDialogOpen] = useState(false)
  const [transferCustomerWalletId, setTransferCustomerWalletId] = useState('')
  const [transferAmount, setTransferAmount] = useState('')
  const [transferDirection, setTransferDirection] =
    useState<TransferDirection>('credit')
  const [transferReason, setTransferReason] = useState('')
  const [refundCustomerWalletId, setRefundCustomerWalletId] = useState('')
  const [refundAmount, setRefundAmount] = useState('')
  const [refundOfTransactionId, setRefundOfTransactionId] = useState('')
  const [refundReason, setRefundReason] = useState('')
  const [refundTransactionLocked, setRefundTransactionLocked] = useState(false)
  const [liveMoneyConfirm, setLiveMoneyConfirm] = useState<
    null | 'transfer' | 'refund'
  >(null)

  const createTransferMutation = useCreateTransferMutation()
  const createRefundMutation = useCreateRefundMutation()

  function openTransferForCustomer(customerWalletId: string) {
    setTransferCustomerWalletId(customerWalletId)
    setTransferAmount('')
    setTransferDirection('credit')
    setTransferReason('')
    setIsTransferDialogOpen(true)
  }

  function openRefundForCustomer(customerWalletId: string) {
    setRefundCustomerWalletId(customerWalletId)
    setRefundAmount('')
    setRefundOfTransactionId('')
    setRefundReason('')
    setRefundTransactionLocked(false)
    setIsRefundDialogOpen(true)
  }

  function openRefundForTransaction(params: {
    customerWalletId: string
    transactionId: string
    amount?: string | null
  }) {
    setRefundCustomerWalletId(params.customerWalletId)
    setRefundOfTransactionId(params.transactionId.trim())
    setRefundAmount(params.amount?.trim() || '')
    setRefundReason('')
    setRefundTransactionLocked(true)
    setIsRefundDialogOpen(true)
  }

  function handleTransferSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (createTransferMutation.isPending) {
      return
    }
    if (portalEnvironment === 'live') {
      setLiveMoneyConfirm('transfer')
      return
    }
    void executeTransfer()
  }

  async function executeTransfer() {
    if (createTransferMutation.isPending) {
      return
    }
    setLiveMoneyConfirm(null)
    try {
      await createTransferMutation.mutateAsync({
        customerWalletId: transferCustomerWalletId.trim(),
        amount: transferAmount.trim().replace(/,/g, ''),
        direction: transferDirection,
        reason:
          transferReason.trim().length > 0 ? transferReason.trim() : undefined,
      })
      setTransferCustomerWalletId('')
      setTransferAmount('')
      setTransferDirection('credit')
      setTransferReason('')
      setIsTransferDialogOpen(false)
    } catch {
      // Error is rendered by mutation state.
    }
  }

  function handleRefundSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (createRefundMutation.isPending) {
      return
    }
    if (portalEnvironment === 'live') {
      setLiveMoneyConfirm('refund')
      return
    }
    void executeRefund()
  }

  async function executeRefund() {
    if (createRefundMutation.isPending) {
      return
    }
    setLiveMoneyConfirm(null)
    try {
      await createRefundMutation.mutateAsync({
        customerWalletId: refundCustomerWalletId.trim(),
        amount: refundAmount.trim().replace(/,/g, ''),
        refundOfTransactionId: refundOfTransactionId.trim(),
        reason: refundReason.trim().length > 0 ? refundReason.trim() : undefined,
      })
      setRefundCustomerWalletId('')
      setRefundAmount('')
      setRefundOfTransactionId('')
      setRefundReason('')
      setRefundTransactionLocked(false)
      setIsRefundDialogOpen(false)
    } catch {
      // Error is rendered by mutation state.
    }
  }

  return {
    portalEnvironment,
    isTransferDialogOpen,
    setIsTransferDialogOpen,
    isRefundDialogOpen,
    setIsRefundDialogOpen,
    transferCustomerWalletId,
    setTransferCustomerWalletId,
    transferAmount,
    setTransferAmount,
    transferDirection,
    setTransferDirection,
    transferReason,
    setTransferReason,
    refundCustomerWalletId,
    setRefundCustomerWalletId,
    refundAmount,
    setRefundAmount,
    refundOfTransactionId,
    setRefundOfTransactionId,
    refundReason,
    setRefundReason,
    refundTransactionLocked,
    createTransferMutation,
    createRefundMutation,
    handleTransferSubmit,
    handleRefundSubmit,
    executeTransfer,
    executeRefund,
    liveMoneyConfirm,
    setLiveMoneyConfirm,
    openTransferForCustomer,
    openRefundForCustomer,
    openRefundForTransaction,
  }
}
