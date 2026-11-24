import { memo, useCallback, useEffect, useId, useRef, useState } from 'react'
import type { MouseEvent } from 'react'

import { clsx } from 'clsx'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { createPortal } from 'react-dom'

import styles from './Pagination.module.scss'
import { ELLIPSIS, getPaginationState, usePagination } from '../hooks/use-pagination'

import Button from '@/Button'
import Input from '@/Input'
import Modal from '@/Modal'
import Select from '@/Select'

type PaginationProps = {
  onPageChange: (currentPage: number) => void
  totalSize: number
  perPageSize: number
  currentPageSiblings?: number
  currentPage: number
  previousText?: string
  nextText?: string
  className?: string
  disabled?: boolean
  isLoading?: boolean
  /** Show the page-size selector only when explicitly enabled and a change callback is supplied. */
  showPageSize?: boolean
  /** Opt in to page sizes. Update size and page together in this callback; page changes reset to 1. */
  onPageSizeChange?: (pageSize: number, page: number) => void
  pageSizeOptions?: readonly number[]
}

const formatNumber = (value: number) => value.toLocaleString('en-US')
const DEFAULT_PAGE_SIZES = [10, 25, 50, 100]

const Pagination = ({
  onPageChange,
  totalSize,
  currentPageSiblings = 2,
  currentPage,
  perPageSize,
  nextText = 'Next',
  previousText = 'Previous',
  className,
  disabled = false,
  isLoading = false,
  showPageSize = false,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZES,
}: PaginationProps) => {
  const { total, pageSize, totalPages, page } = getPaginationState({ totalSize, perPageSize, currentPage })
  const paginationRange = usePagination({ totalSize, perPageSize, currentPage, currentPageSiblings })
  const [jumpOpen, setJumpOpen] = useState(false)
  const [jumpValue, setJumpValue] = useState('')
  const [pending, setPending] = useState(false)
  const [navigationError, setNavigationError] = useState('')
  const navigationLock = useRef(false)
  const lastClamp = useRef('')
  const navigationRef = useRef<HTMLElement>(null)
  const returnFocus = useRef<HTMLButtonElement | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const goRef = useRef<HTMLButtonElement>(null)
  const id = useId()
  const busy = disabled || isLoading || pending
  const start = total && pageSize ? (page - 1) * pageSize + 1 : 0
  const end = Math.min(page * pageSize, total)
  const jumpPage = /^\d+$/.test(jumpValue) ? Number(jumpValue) : NaN
  const validJump = Number.isSafeInteger(jumpPage) && jumpPage >= 1 && jumpPage <= totalPages
  const sizes = [...new Set([perPageSize, ...pageSizeOptions])]
    .filter((size) => Number.isSafeInteger(size) && size > 0)
    .sort((a, b) => a - b)

  const runChange = useCallback(
    async (action: () => unknown) => {
      if (disabled || isLoading || navigationLock.current) return false
      navigationLock.current = true
      setPending(true)
      setNavigationError('')
      try {
        if ((await action()) === false) return false
        return true
      } catch {
        setNavigationError('Unable to change page. Please try again.')
        return false
      } finally {
        navigationLock.current = false
        setPending(false)
      }
    },
    [disabled, isLoading]
  )

  const changePage = useCallback(
    async (nextPage: number, force = false) => {
      if (!Number.isSafeInteger(nextPage) || nextPage < 1 || nextPage > Math.max(1, totalPages)) return false
      if (!force && nextPage === page) return true
      return runChange(() => onPageChange(nextPage))
    },
    [onPageChange, page, runChange, totalPages]
  )

  // Correct stale controlled values after filtering, once the parent has finished loading.
  useEffect(() => {
    if (!pageSize || disabled || isLoading || pending) return
    if (currentPage === page) {
      lastClamp.current = ''
      return
    }
    const key = `${currentPage}:${pageSize}:${totalPages}`
    if (lastClamp.current === key) return
    lastClamp.current = key
    changePage(page, true)
  }, [currentPage, page, pageSize, totalPages, disabled, isLoading, pending, changePage])

  const trapFocus = useCallback((event: KeyboardEvent) => {
    if (event.key !== 'Tab') return
    const controls = [inputRef.current, cancelRef.current, goRef.current].filter((control): control is
      | HTMLInputElement
      | HTMLButtonElement => Boolean(control && !control.disabled))
    const first = controls[0]
    const last = controls[controls.length - 1]
    if (!dialogRef.current?.contains(document.activeElement)) {
      event.preventDefault()
      if (event.shiftKey) last?.focus()
      else first?.focus()
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }, [])

  useEffect(() => {
    if (!jumpOpen) return
    const navigation = navigationRef.current
    inputRef.current?.focus()
    inputRef.current?.select()
    document.addEventListener('keydown', trapFocus)
    return () => {
      document.removeEventListener('keydown', trapFocus)
      const target = returnFocus.current
      if (target?.isConnected && !target.disabled) target.focus()
      else {
        const active = Array.from(navigation?.querySelectorAll<HTMLButtonElement>('[aria-current="page"]') ?? []).find(
          (button) => !button.disabled && button.getClientRects().length > 0
        )
        if (active) active.focus()
        else navigation?.focus()
      }
    }
  }, [jumpOpen, trapFocus])

  const openJump = (trigger: HTMLButtonElement) => {
    if (busy || totalPages < 2) return
    returnFocus.current = trigger
    setJumpValue(String(page))
    setJumpOpen(true)
  }

  return (
    <nav
      ref={navigationRef}
      aria-label="pagination"
      aria-busy={isLoading || pending}
      tabIndex={-1}
      className={clsx(styles.pagination, className)}
    >
      <div className={styles.summary}>
        <p className={styles.stats} aria-live="polite" aria-atomic="true">
          Showing {formatNumber(start)}–{formatNumber(end)} of <span>{formatNumber(total)}</span>
        </p>
        {showPageSize && onPageSizeChange && (
          <Select
            aria-label="Rows per page"
            className={styles.pageSize}
            label="Rows per page"
            value={perPageSize}
            disabled={busy}
            options={sizes.map((size) => ({ label: formatNumber(size), value: size }))}
            onChange={(value) => {
              const size = Number(value)
              if (size !== perPageSize && sizes.includes(size)) runChange(() => onPageSizeChange(size, 1))
            }}
          />
        )}
      </div>
      <div className={styles.controls}>
        <Button
          type="button"
          size="sm"
          skin="outline"
          className={clsx(styles.control, styles.boundary)}
          aria-label="First page"
          disabled={busy || page <= 1 || !totalPages}
          onClick={() => changePage(1)}
        >
          <ChevronsLeft size={18} aria-hidden="true" />
        </Button>
        <Button
          type="button"
          size="sm"
          skin="outline"
          className={clsx(styles.control, styles.direction)}
          aria-label="Previous page"
          disabled={busy || page <= 1 || !totalPages}
          onClick={() => changePage(page - 1)}
        >
          <ChevronLeft size={18} aria-hidden="true" />
          <span className={styles.directionText}>{previousText}</span>
        </Button>
        <Button
          type="button"
          size="sm"
          skin="outline"
          className={clsx(styles.control, styles.pageIndicator)}
          aria-label={`Jump to page, page ${formatNumber(totalPages ? page : 0)} of ${formatNumber(totalPages)}`}
          aria-haspopup="dialog"
          aria-current={totalPages ? 'page' : undefined}
          aria-expanded={jumpOpen}
          aria-controls={jumpOpen ? `${id}-dialog` : undefined}
          disabled={busy || totalPages < 2}
          onClick={(event: MouseEvent<HTMLButtonElement>) => openJump(event.currentTarget)}
        >
          <span>
            Page {formatNumber(totalPages ? page : 0)} of {formatNumber(totalPages)}
          </span>
          <ChevronDown size={16} aria-hidden="true" />
        </Button>
        <ul className={styles.pageList}>
          {paginationRange.map((value, index) => (
            <li key={value === ELLIPSIS ? `ellipsis-${index}` : value}>
              {value === ELLIPSIS ? (
                <Button
                  type="button"
                  size="sm"
                  skin="flat"
                  className={styles.control}
                  aria-label="Jump to page"
                  aria-haspopup="dialog"
                  aria-expanded={jumpOpen}
                  aria-controls={jumpOpen ? `${id}-dialog` : undefined}
                  disabled={busy}
                  onClick={(event: MouseEvent<HTMLButtonElement>) => openJump(event.currentTarget)}
                >
                  …
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  skin={value === page ? 'solid' : 'outline'}
                  className={clsx(styles.control, { [styles.active]: value === page })}
                  aria-label={`Page ${formatNumber(Number(value))}${
                    value === page ? ` of ${formatNumber(totalPages)}, jump to page` : ''
                  }`}
                  aria-current={value === page ? 'page' : undefined}
                  aria-haspopup={value === page ? 'dialog' : undefined}
                  aria-expanded={value === page ? jumpOpen : undefined}
                  aria-controls={value === page && jumpOpen ? `${id}-dialog` : undefined}
                  disabled={busy || totalPages < 2}
                  onClick={(event: MouseEvent<HTMLButtonElement>) =>
                    value === page ? openJump(event.currentTarget) : changePage(Number(value))
                  }
                >
                  {formatNumber(Number(value))}
                </Button>
              )}
            </li>
          ))}
        </ul>
        <Button
          type="button"
          size="sm"
          skin="outline"
          className={clsx(styles.control, styles.direction)}
          aria-label="Next page"
          disabled={busy || page >= totalPages}
          onClick={() => changePage(page + 1)}
        >
          <span className={styles.directionText}>{nextText}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </Button>
        <Button
          type="button"
          size="sm"
          skin="outline"
          className={clsx(styles.control, styles.boundary)}
          aria-label="Last page"
          disabled={busy || page >= totalPages}
          onClick={() => changePage(totalPages)}
        >
          <ChevronsRight size={18} aria-hidden="true" />
        </Button>
      </div>
      {navigationError && (
        <p className={styles.error} role="alert">
          {navigationError}
        </p>
      )}
      {jumpOpen &&
        createPortal(
          <Modal isOpen onClose={() => setJumpOpen(false)} className={styles.jumpModal}>
            <div
              id={`${id}-dialog`}
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${id}-title`}
              aria-describedby={`${id}-hint`}
              ref={dialogRef}
            >
              <h2 id={`${id}-title`} className={styles.jumpTitle}>
                Jump to page
              </h2>
              <form
                noValidate
                onSubmit={async (event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  if (validJump && !busy && (await changePage(jumpPage))) setJumpOpen(false)
                }}
              >
                <Input
                  id={`${id}-input`}
                  ref={inputRef}
                  label="Page number"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  value={jumpValue}
                  disabled={busy}
                  aria-describedby={`${id}-hint`}
                  aria-invalid={!validJump}
                  onChange={(event) => setJumpValue(event.target.value)}
                />
                <p id={`${id}-hint`} className={styles.jumpHint}>
                  Enter a whole number from 1 to {formatNumber(totalPages)}.
                </p>
                {navigationError && (
                  <p className={styles.error} role="alert">
                    {navigationError}
                  </p>
                )}
                <div className={styles.jumpActions}>
                  <Button ref={cancelRef} type="button" skin="outline" onClick={() => setJumpOpen(false)}>
                    Cancel
                  </Button>
                  <Button ref={goRef} type="submit" disabled={busy || !validJump} isLoading={pending}>
                    Go to page
                  </Button>
                </div>
              </form>
            </div>
          </Modal>,
          document.body
        )}
    </nav>
  )
}

Pagination.displayName = 'Pagination'

export default memo(Pagination)
export type { PaginationProps }
