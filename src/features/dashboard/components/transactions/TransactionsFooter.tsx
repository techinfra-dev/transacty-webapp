import { PaginationFooter } from '../../../../components/ui/PaginationFooter.tsx'
import { transactionPageSizeOptions } from './transactionConstants.ts'

type TransactionsFooterProps = {
  startItem: number
  endItem: number
  totalItems: number
  pageSize: number
  currentPage: number
  totalPages: number
  isPending: boolean
  isFetching?: boolean
  isLiveEnvironment: boolean
  onPageSizeChange: (value: number) => void
  onPreviousPage: () => void
  onNextPage: () => void
}

export function TransactionsFooter({
  startItem,
  endItem,
  totalItems,
  pageSize,
  currentPage,
  totalPages,
  isPending,
  isFetching = false,
  isLiveEnvironment,
  onPageSizeChange,
  onPreviousPage,
  onNextPage,
}: TransactionsFooterProps) {
  return (
    <PaginationFooter
      startItem={startItem}
      endItem={endItem}
      totalItems={totalItems}
      pageSize={pageSize}
      pageSizeOptions={transactionPageSizeOptions}
      pageSizeAriaLabel="Select transactions per page"
      currentPage={currentPage}
      totalPages={totalPages}
      isPending={isPending}
      isFetching={isFetching}
      isLiveEnvironment={isLiveEnvironment}
      disablePageSizeWhenEmpty
      onPageSizeChange={onPageSizeChange}
      onPreviousPage={onPreviousPage}
      onNextPage={onNextPage}
    />
  )
}
