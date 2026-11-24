import { useMemo } from 'react'

import useScreenSize from './use-screen-size'

const ELLIPSIS = '...'

type usePaginationProps = {
  totalSize: number
  perPageSize: number
  currentPageSiblings?: number
  currentPage: number
}

const getPaginationState = ({ totalSize, perPageSize, currentPage }: usePaginationProps) => {
  const total = Number.isFinite(totalSize) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(totalSize))) : 0
  const pageSize = Number.isSafeInteger(perPageSize) && perPageSize > 0 ? perPageSize : 0
  const totalPages = pageSize ? Math.ceil(total / pageSize) : 0
  const requestedPage = Number.isFinite(currentPage) ? Math.trunc(currentPage) : 1
  const page = Math.min(Math.max(1, requestedPage), Math.max(1, totalPages))
  return { total, pageSize, totalPages, page }
}

// Only the visible window is allocated, even for millions of pages or an oversized sibling setting.
const getPaginationRange = (props: usePaginationProps): (number | typeof ELLIPSIS)[] => {
  const { page, totalPages } = getPaginationState(props)
  if (!totalPages) return []
  const siblings = Number.isFinite(props.currentPageSiblings)
    ? Math.min(2, Math.max(0, Math.floor(props.currentPageSiblings ?? 2)))
    : 2
  const windowSize = siblings * 2 + 1
  if (totalPages <= windowSize + 4) return Array.from({ length: totalPages }, (_, index) => index + 1)

  const start = Math.max(2, Math.min(page - siblings, totalPages - windowSize))
  const end = Math.min(totalPages - 1, Math.max(page + siblings, windowSize + 1))
  const pages: (number | typeof ELLIPSIS)[] = [1]
  if (start > 2) pages.push(start === 3 ? 2 : ELLIPSIS)
  for (let value = start; value <= end; value++) pages.push(value)
  if (end < totalPages - 1) pages.push(end === totalPages - 2 ? totalPages - 1 : ELLIPSIS)
  pages.push(totalPages)
  return pages
}

const usePagination = ({ totalSize, perPageSize, currentPage, currentPageSiblings = 2 }: usePaginationProps) => {
  const { isMobile, isTablet } = useScreenSize()
  const siblings = isMobile || isTablet ? Math.min(1, currentPageSiblings) : currentPageSiblings
  return useMemo(
    () => getPaginationRange({ totalSize, perPageSize, currentPage, currentPageSiblings: siblings }),
    [totalSize, perPageSize, currentPage, siblings]
  )
}

export { usePagination, ELLIPSIS, getPaginationRange, getPaginationState }
export type { usePaginationProps }
