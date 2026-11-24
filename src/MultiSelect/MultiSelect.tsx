import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { clsx } from 'clsx'
import { ChevronDown, X } from 'lucide-react'
import { createPortal } from 'react-dom'

import styles from './MultiSelect.module.scss'

import Button from '@/Button'
import Input from '@/Input'

export type MultiSelectValue = string | number
export type MultiSelectOption<T extends MultiSelectValue = MultiSelectValue> = {
  label: string | number
  value: T
  disabled?: boolean
}
export interface MultiSelectProps<T extends MultiSelectValue = MultiSelectValue> {
  'aria-label'?: string
  label?: ReactNode
  options: MultiSelectOption<T>[]
  selectedOptions?: MultiSelectOption<T>[]
  value?: T[] | null
  onChange: (values: T[] | null) => void
  placeholder?: string
  required?: boolean
  disabled?: boolean
  readOnly?: boolean
  className?: string
  isError?: boolean
  errorMessage?: string
  searchable?: boolean
  searchPlaceholder?: string
  noOptionsMessage?: string
  onSearch?: (query: string) => void
  filterOptions?: boolean
  displayMode?: 'compact' | 'expanded'
  maxVisibleTags?: number
  showSelectAll?: boolean
  clearable?: boolean
  leadingIcon?: ReactNode
}

const MultiSelect = <T extends MultiSelectValue>({
  label,
  options,
  selectedOptions = [],
  value,
  onChange,
  placeholder = 'Select options',
  required = false,
  disabled = false,
  readOnly = false,
  className,
  isError = false,
  errorMessage = 'This field is required',
  searchable = false,
  searchPlaceholder = 'Search options',
  noOptionsMessage = 'No options found',
  onSearch,
  filterOptions = true,
  displayMode = 'compact',
  maxVisibleTags = 2,
  showSelectAll = true,
  clearable = true,
  leadingIcon,
  'aria-label': ariaLabel,
}: MultiSelectProps<T>) => {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [position, setPosition] = useState({ left: 0, top: 0, width: 0, maxHeight: 320 })
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const cache = useRef(new Map<T, string | number>())
  const selected = [...new Set(value ?? [])]
  const labels = new Map([
    ...cache.current,
    ...options.map((option) => [option.value, option.label] as const),
    ...selectedOptions.map((option) => [option.value, option.label] as const),
  ])
  useEffect(() => {
    cache.current = new Map(selected.map((item) => [item, labels.get(item) ?? item]))
  })
  const locked = disabled || readOnly
  const filtered =
    searchable && filterOptions
      ? options.filter((option) => String(option.label).toLowerCase().includes(search.trim().toLowerCase()))
      : options
  const available = [...new Set(filtered.filter((option) => !option.disabled).map((option) => option.value))]
  const all = available.length > 0 && available.every((item) => selected.includes(item))
  const limit =
    displayMode === 'expanded'
      ? selected.length
      : Math.max(0, Number.isFinite(maxVisibleTags) ? Math.floor(maxVisibleTags) : 2)
  const close = (restore = false) => {
    setOpen(false)
    setSearch('')
    if (restore) trigger.current?.focus()
  }
  const emit = (values: T[]) => {
    if (!locked && (values.length !== selected.length || values.some((item, index) => item !== selected[index])))
      onChange(values.length ? values : null)
  }
  const toggle = (item: T) =>
    emit(selected.includes(item) ? selected.filter((current) => current !== item) : [...selected, item])

  useEffect(() => {
    if (!open || locked) return
    const place = () => {
      const rect = root.current?.getBoundingClientRect()
      if (!rect) return
      const below = window.innerHeight - rect.bottom - 12
      const above = rect.top - 12
      const height = Math.max(0, Math.min(360, Math.max(below, above)))
      const down = below >= Math.min(280, above)
      setPosition({
        left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.min(rect.width, window.innerWidth - 16) - 8)),
        top: down ? rect.bottom + 4 : Math.max(8, rect.top - height - 4),
        width: Math.min(rect.width, window.innerWidth - 16),
        maxHeight: down ? Math.max(0, Math.min(360, below)) : height,
      })
    }
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node) && !panel.current?.contains(event.target as Node)) {
        setOpen(false)
        setSearch('')
      }
    }
    const escape = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        (panel.current?.contains(event.target as Node) || root.current?.contains(event.target as Node))
      ) {
        event.stopPropagation()
        event.preventDefault()
        setOpen(false)
        setSearch('')
        trigger.current?.focus()
      }
    }
    place()
    panel.current?.querySelector<HTMLElement>('input:not(:disabled), button:not(:disabled)')?.focus()
    document.addEventListener('mousedown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape, true)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape, true)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, locked])

  return (
    <div ref={root} className={clsx(styles.field, className)}>
      {label && (
        <label id={`${id}-label`} htmlFor={`${id}-trigger`} className={styles.label}>
          {label}
          {required && <span className="asterick">*</span>}
        </label>
      )}
      <div
        className={clsx(styles.triggerRow, {
          [styles.expandedField]: displayMode === 'expanded',
          [styles.invalid]: isError,
        })}
      >
        {displayMode === 'expanded' && selected.length > 0 && (
          <div className={styles.removals} aria-label="Selected options">
            {selected.map((item) => (
              <span className={styles.removableTag} key={`${typeof item}:${item}`}>
                <span>{labels.get(item) ?? item}</span>
                <button
                  type="button"
                  disabled={locked}
                  aria-label={`Remove ${labels.get(item) ?? item}`}
                  onClick={() => toggle(item)}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}
        <button
          ref={trigger}
          id={`${id}-trigger`}
          type="button"
          className={clsx(styles.trigger, { [styles.invalid]: isError })}
          aria-label={ariaLabel || (!label ? placeholder : undefined)}
          aria-labelledby={label ? `${id}-label` : undefined}
          aria-expanded={open && !locked}
          aria-controls={open && !locked ? `${id}-panel` : undefined}
          aria-describedby={isError ? `${id}-error` : undefined}
          aria-invalid={isError}
          aria-disabled={locked}
          disabled={disabled}
          onClick={() => {
            if (!locked) {
              if (open) close()
              else setOpen(true)
            }
          }}
        >
          {leadingIcon}
          <span className={clsx(styles.tags, { [styles.summary]: displayMode === 'expanded' && selected.length > 0 })}>
            {displayMode === 'expanded' && selected.length > 0 ? (
              `${selected.length} selected`
            ) : !selected.length ? (
              <span className={styles.placeholder}>{placeholder}</span>
            ) : (
              selected.slice(0, limit).map((item) => (
                <span className={styles.tag} key={`${typeof item}:${item}`}>
                  {labels.get(item) ?? item}
                </span>
              ))
            )}
            {selected.length > limit && <span className={styles.more}>+{selected.length - limit} more</span>}
          </span>
          <ChevronDown size={18} aria-hidden="true" />
        </button>
      </div>
      {isError && (
        <span id={`${id}-error`} className="error">
          {errorMessage}
        </span>
      )}
      {open &&
        !locked &&
        createPortal(
          <div
            ref={panel}
            onBlur={(event) => {
              if (
                !panel.current?.contains(event.relatedTarget as Node) &&
                !root.current?.contains(event.relatedTarget as Node)
              )
                close()
            }}
            id={`${id}-panel`}
            role="group"
            aria-label={ariaLabel || (typeof label === 'string' ? label : 'Select options')}
            className={styles.panel}
            style={position}
          >
            {searchable && (
              <div className={styles.search}>
                <Input
                  type="search"
                  aria-label={searchPlaceholder}
                  placeholder={searchPlaceholder}
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value)
                    onSearch?.(event.target.value)
                  }}
                />
              </div>
            )}
            <div className={styles.toolbar}>
              <span aria-live="polite">{selected.length} selected</span>
              {showSelectAll && (
                <Button
                  type="button"
                  skin="flat"
                  size="sm"
                  disabled={!available.length}
                  onClick={() =>
                    emit(
                      all
                        ? selected.filter((item) => !available.includes(item))
                        : [...new Set([...selected, ...available])]
                    )
                  }
                >
                  {all ? 'Deselect' : 'Select'} {search.trim() ? 'matching' : filterOptions ? 'all' : 'loaded'}
                </Button>
              )}
            </div>
            <div className={styles.options}>
              {filtered.map((option) => (
                <label className={styles.option} key={`${typeof option.value}:${option.value}`}>
                  <input
                    type="checkbox"
                    checked={selected.includes(option.value)}
                    disabled={option.disabled}
                    onChange={() => toggle(option.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        if (!option.disabled) toggle(option.value)
                      }
                    }}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
              {!filtered.length && <p className={styles.empty}>{noOptionsMessage}</p>}
            </div>
            <div className={styles.footer}>
              {clearable && (
                <Button type="button" size="sm" skin="flat" disabled={!selected.length} onClick={() => emit([])}>
                  Clear all
                </Button>
              )}
              <Button type="button" size="sm" onClick={() => close(true)}>
                Done
              </Button>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
export default MultiSelect
