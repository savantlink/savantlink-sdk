import { useMemo } from 'react'

import useScreenSize from './use-screen-size'
import { range } from '../services/number'

const ELLIPSIS = '...'

type usePaginationProps = {
  totalSize: number
  perPageSize: number
  currentPageSiblings: number
  currentPage: number
}

const usePagination = ({ totalSize, perPageSize, currentPageSiblings, currentPage }: usePaginationProps) => {
  const { isMobile } = useScreenSize()

  const paginationRange = useMemo(() => {
    if (totalSize <= 0 || perPageSize <= 0) {
      return []
    }

    const totalPageCount = Math.ceil(totalSize / perPageSize)

    // Keep mobile pagination compact.
    const siblingCount = isMobile ? 1 : currentPageSiblings

    // first + last + current + 2 ellipses + siblings on both sides
    const totalPageNumbers = 2 * siblingCount + 5

    // No ellipsis needed.
    if (totalPageCount <= totalPageNumbers) {
      return range(1, totalPageCount)
    }

    const leftSiblingIndex = Math.max(currentPage - siblingCount, 1)

    const rightSiblingIndex = Math.min(currentPage + siblingCount, totalPageCount)

    const showLeftEllipsis = leftSiblingIndex > 2
    const showRightEllipsis = rightSiblingIndex < totalPageCount - 1

    const firstPageIndex = 1
    const lastPageIndex = totalPageCount

    // Near the beginning.
    if (!showLeftEllipsis && showRightEllipsis) {
      const leftItemCount = isMobile ? 3 : 3 + 2 * siblingCount
      const leftRange = range(1, leftItemCount)

      return [...leftRange, ELLIPSIS, lastPageIndex]
    }

    // Near the end.
    if (showLeftEllipsis && !showRightEllipsis) {
      const rightItemCount = isMobile ? 3 : 3 + 2 * siblingCount

      const rightRange = range(totalPageCount - rightItemCount + 1, totalPageCount)

      return [firstPageIndex, ELLIPSIS, ...rightRange]
    }

    // Somewhere in the middle.
    if (showLeftEllipsis && showRightEllipsis) {
      const middleRange = range(leftSiblingIndex, rightSiblingIndex)

      return [firstPageIndex, ELLIPSIS, ...middleRange, ELLIPSIS, lastPageIndex]
    }

    return range(firstPageIndex, lastPageIndex)
  }, [totalSize, perPageSize, currentPageSiblings, currentPage, isMobile])

  return paginationRange
}

export { usePagination, ELLIPSIS }
export type { usePaginationProps }
