import { memo } from 'react'

import { clsx } from 'clsx'
import { ChevronLeft, ChevronRight } from 'lucide-react'

import styles from './Pagination.module.scss'
import { ELLIPSIS, usePagination } from '../hooks'

type PaginationProps = {
  onPageChange: (currentPage: number) => void
  totalSize: number
  perPageSize: number
  currentPageSiblings: number
  currentPage: number
  previousText?: string
  nextText?: string
  className?: string
}

const Pagination = ({
  onPageChange,
  totalSize,
  currentPageSiblings,
  currentPage,
  perPageSize,
  nextText = 'Next',
  previousText = 'Prev',
  className,
  ...props
}: PaginationProps) => {
  const paginationRange =
    usePagination({
      totalSize,
      perPageSize,
      currentPageSiblings,
      currentPage,
    }) ?? []

  if (currentPage === 0 || paginationRange.length < 2) {
    return null
  }

  if (totalSize <= 0 || perPageSize <= 0 || currentPage <= 0) {
    return null
  }

  const skip = (currentPage - 1) * perPageSize
  const start = skip + 1
  const end = Math.min(currentPage * perPageSize, totalSize)

  const range = `${start} - ${end}`

  const totalPageCount = Math.ceil(totalSize / perPageSize)

  return (
    <nav role="navigation" aria-label="pagination" className={clsx(styles.pagination, className)} {...props}>
      <p className={styles.stats}>
        Showing {range} of <span>{totalSize}</span>
      </p>
      <ul className={styles.wrapper}>
        {/* Left navigation */}
        <li>
          <button
            className={clsx(styles.item, styles.navigation)}
            disabled={currentPage === 1}
            onClick={() => onPageChange(currentPage - 1)}
          >
            <ChevronLeft />
            <span className={styles.text}>{previousText}</span>
          </button>
        </li>
        {paginationRange?.map((pageNumber, index) => {
          if (pageNumber === ELLIPSIS) {
            return (
              <li key={`ellipsis-${index}`} className={styles.ellipsis}>
                &#8230;
              </li>
            )
          }

          if (typeof pageNumber !== 'number') return null

          return (
            <li
              aria-label={`page ${pageNumber}`}
              aria-current={currentPage === pageNumber ? 'true' : 'false'}
              key={index}
              className={clsx(styles.item, styles.pill, {
                [styles.active]: pageNumber === currentPage,
              })}
              onClick={() => onPageChange(pageNumber)}
            >
              {pageNumber}
            </li>
          )
        })}

        {/* Right Navigation */}
        <li>
          <button
            className={clsx(styles.item, styles.navigation)}
            disabled={currentPage >= totalPageCount}
            onClick={() => onPageChange(currentPage + 1)}
          >
            <span className={styles.text}>{nextText}</span>
            <ChevronRight />
          </button>
        </li>
      </ul>
    </nav>
  )
}

Pagination.displayName = 'Pagination'

export default memo(Pagination)
export type { PaginationProps }
