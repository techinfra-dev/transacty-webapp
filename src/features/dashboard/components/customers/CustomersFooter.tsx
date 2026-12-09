import { PaginationFooter } from '../../../../components/ui/PaginationFooter.tsx'
import { pageSizeOptions } from './customerViewUtils.tsx'

type CustomersFooterProps = {
  startItem: number
  endItem: number
  totalItems: number
  pageSize: number
  currentPage: number
  totalPages: number
  isPending: boolean
  isLiveEnvironment: boolean
  onPageSizeChange: (value: number) => void
  onPreviousPage: () => void
  onNextPage: () => void
}

export function CustomersFooter({
  startItem,
  endItem,
  totalItems,
  pageSize,
  currentPage,
  totalPages,
  isPending,
  isLiveEnvironment,
  onPageSizeChange,
  onPreviousPage,
  onNextPage,
}: CustomersFooterProps) {
  return (
    <PaginationFooter
      startItem={startItem}
      endItem={endItem}
      totalItems={totalItems}
      pageSize={pageSize}
      pageSizeOptions={pageSizeOptions}
      pageSizeAriaLabel="Select customers per page"
      currentPage={currentPage}
      totalPages={totalPages}
      isPending={isPending}
      isLiveEnvironment={isLiveEnvironment}
      onPageSizeChange={onPageSizeChange}
      onPreviousPage={onPreviousPage}
      onNextPage={onNextPage}
    />
  )
}
