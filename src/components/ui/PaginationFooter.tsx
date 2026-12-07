function ChevronLeftIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M15 18l-6-6 6-6" />
    </svg>
  )
}

function ChevronRightIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M9 18l6-6-6-6" />
    </svg>
  )
}

export type PaginationFooterOption = {
  value: string
  label: string
}

type PaginationFooterProps = {
  startItem: number
  endItem: number
  totalItems: number
  pageSize: number
  pageSizeOptions: readonly PaginationFooterOption[]
  pageSizeAriaLabel: string
  currentPage: number
  totalPages: number
  isPending: boolean
  isFetching?: boolean
  isLiveEnvironment: boolean
  disablePageSizeWhenEmpty?: boolean
  onPageSizeChange: (value: number) => void
  onPreviousPage: () => void
  onNextPage: () => void
}

/** Shared table pagination footer matching Transactions and Customers styling. */
export function PaginationFooter({
  startItem,
  endItem,
  totalItems,
  pageSize,
  pageSizeOptions,
  pageSizeAriaLabel,
  currentPage,
  totalPages,
  isPending,
  isFetching = false,
  isLiveEnvironment,
  disablePageSizeWhenEmpty = false,
  onPageSizeChange,
  onPreviousPage,
  onNextPage,
}: PaginationFooterProps) {
  const pagerBusy = isPending || isFetching

  return (
    <footer className="tx-history-foot">
      <p className="tx-history-foot-info">
        Showing{' '}
        <b>
          {totalItems === 0 ? 0 : startItem}–{endItem}
        </b>{' '}
        of <b>{totalItems}</b>
      </p>

      {!isLiveEnvironment ? (
        <span className="tx-history-test-banner" role="status">
          <i aria-hidden />
          Test mode
        </span>
      ) : null}

      <div className="tx-history-foot-spacer" />

      <div className="tx-history-page-size-wrap">
        <select
          className="tx-history-page-size-select"
          aria-label={pageSizeAriaLabel}
          value={String(pageSize)}
          disabled={pagerBusy || (disablePageSizeWhenEmpty && totalItems === 0)}
          onChange={(event) => {
            const next = Number(event.target.value)
            if (Number.isFinite(next) && next > 0) {
              onPageSizeChange(next)
            }
          }}
        >
          {pageSizeOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="tx-history-page-size-suffix">per page</span>
      </div>

      <div className="tx-history-pager">
        <button
          type="button"
          className="tx-history-pager-btn"
          disabled={currentPage <= 1 || pagerBusy}
          onClick={onPreviousPage}
        >
          <ChevronLeftIcon />
          Prev
        </button>
        <span className="tx-history-pager-pos">
          Page {currentPage} of {totalPages}
        </span>
        <button
          type="button"
          className="tx-history-pager-btn"
          disabled={currentPage >= totalPages || pagerBusy}
          onClick={onNextPage}
        >
          Next
          <ChevronRightIcon />
        </button>
      </div>
    </footer>
  )
}