/* eslint-disable import/no-named-as-default */
import { FC, KeyboardEvent, ReactNode, useEffect, useId, useRef, useState } from 'react'

import { clsx } from 'clsx'
import { ChevronDown } from 'lucide-react'
import { createPortal } from 'react-dom'

import styles from './Select.module.scss'

import useAnchoredPosition from '@/hooks/use-anchored-position'

type SelectOptions = string | number | null

interface SelectProps {
  'aria-label'?: string
  label?: string | ReactNode
  options: { label: string | number; value: string | number }[]
  onChange: (selectedValue: SelectOptions) => void
  placeholder?: string
  value?: SelectOptions
  required?: boolean
  className?: string
  disabled?: boolean
  readOnly?: boolean
  isError?: boolean
  errorMessage?: string
  searchable?: boolean
  searchPlaceholder?: string
  noOptionsMessage?: string
  onSearch?: (query: string) => void
  /** Set to false when `onSearch` searches on the server: the options are then shown as given, not re-filtered by label. */
  filterOptions?: boolean
  leadingIcon?: ReactNode
}

const Select: FC<SelectProps> = ({
  label,
  options,
  placeholder = 'Select an option',
  value,
  onChange,
  required = false,
  className,
  disabled = false,
  readOnly = false,
  isError = false,
  errorMessage = 'This field is required',
  searchable = false,
  searchPlaceholder = 'Search options',
  noOptionsMessage = 'No options found',
  onSearch,
  filterOptions = true,
  leadingIcon,
  'aria-label': ariaLabel,
}) => {
  const id = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [focusedIndex, setFocusedIndex] = useState<number>(-1)
  const [searchQuery, setSearchQuery] = useState('')
  const selectRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const isListOpen = isOpen && !disabled && !readOnly
  const panelPosition = useAnchoredPosition(isListOpen, triggerRef, panelRef, { gap: 6, maxHeight: 240 })
  // The list is portaled, so "inside the select" covers both the field and the list
  const isInside = (node: EventTarget | null) =>
    !!node && (!!selectRef.current?.contains(node as Node) || !!panelRef.current?.contains(node as Node))

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!isInside(event.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Focus the search once the panel ref is attached; autoFocus runs before it, so the trigger's blur would close the list
  useEffect(() => {
    if (isListOpen && searchable) panelRef.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus()
  }, [isListOpen, searchable])

  // Reset focus when dropdown closes
  useEffect(() => {
    if (!isOpen) {
      setFocusedIndex(-1)
      setSearchQuery('')
    }
  }, [isOpen])

  const filteredOptions =
    searchable && filterOptions
      ? options.filter((option) => String(option.label).toLowerCase().includes(searchQuery.trim().toLowerCase()))
      : options

  useEffect(() => {
    if (isOpen && focusedIndex >= 0)
      document.getElementById(`${id}-option-${focusedIndex}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [focusedIndex, isOpen, id])

  const handleSelect = (selectedValue: string | number) => {
    if (disabled || readOnly) return
    onChange(selectedValue)
    setIsOpen(false)
    triggerRef.current?.focus()
  }

  const isSelected = (optionValue: string | number) => value === optionValue
  const selectedOption = options.find((option) => isSelected(option.value))
  const hasSelection = !!selectedOption || (value !== null && value !== undefined && value !== '')

  // Keyboard navigation
  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (disabled || readOnly) return
    switch (e.key) {
      case 'Enter':
      case ' ':
        e.preventDefault()
        if (isOpen && filteredOptions[focusedIndex]) handleSelect(filteredOptions[focusedIndex].value)
        else setIsOpen(!isOpen)
        break
      case 'Escape':
        e.preventDefault()
        setIsOpen(false)
        triggerRef.current?.focus()
        break
      case 'Tab':
        // Tabbing from the portaled search would leave the page order, so continue from the trigger instead
        if (isOpen) {
          setIsOpen(false)
          if (e.currentTarget !== triggerRef.current) triggerRef.current?.focus()
        }
        break
      case 'ArrowDown':
        e.preventDefault()
        if (!isOpen) setIsOpen(true)
        setFocusedIndex((prev) => (prev < filteredOptions.length - 1 ? prev + 1 : 0))
        break
      case 'ArrowUp':
        e.preventDefault()
        if (!isOpen) setIsOpen(true)
        setFocusedIndex((prev) => (prev > 0 ? prev - 1 : filteredOptions.length - 1))
        break
      default:
        break
    }
  }

  return (
    <div
      className={clsx(styles.select, className, {
        [styles.selectOpen]: isOpen,
        [styles.selectDisabled]: disabled,
        [styles.selectReadOnly]: readOnly,
      })}
      onBlur={(event) => {
        if (!isInside(event.relatedTarget)) setIsOpen(false)
      }}
      ref={selectRef}
    >
      {label && (
        <label id={`${id}-label`} htmlFor={`${id}-trigger`} className={styles.label}>
          {label}
          {required && <span className="asterick">*</span>}
        </label>
      )}
      <button
        type="button"
        disabled={disabled}
        className={clsx(styles.selectTrigger, styles.select__single, {
          [styles.selectError]: isError,
        })}
        id={`${id}-trigger`}
        ref={triggerRef}
        onClick={() => !disabled && !readOnly && setIsOpen(!isOpen)}
        tabIndex={disabled || readOnly ? -1 : 0}
        role="combobox"
        aria-label={ariaLabel || (!label ? placeholder : undefined)}
        aria-labelledby={label ? `${id}-label` : undefined}
        aria-disabled={disabled || readOnly}
        aria-controls={isOpen ? `${id}-list` : undefined}
        aria-activedescendant={isOpen && focusedIndex >= 0 ? `${id}-option-${focusedIndex}` : undefined}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-invalid={isError}
        aria-describedby={isError ? `${id}-error` : undefined}
        onKeyDown={handleKeyDown}
      >
        {leadingIcon && <span className={styles.leadingIcon}>{leadingIcon}</span>}
        {hasSelection ? (
          <span className={styles.singleValue}>{selectedOption?.label ?? value}</span>
        ) : (
          <span className={styles.placeholder}>{placeholder}</span>
        )}
        {!disabled && !readOnly && (
          <span className={styles.chevron}>
            <ChevronDown className={isOpen ? styles.chevron__open : ''} />
          </span>
        )}
      </button>
      {isListOpen &&
        createPortal(
          <div
            ref={panelRef}
            className={styles.selectDropdown}
            style={panelPosition}
            onBlur={(event) => {
              if (!isInside(event.relatedTarget)) setIsOpen(false)
            }}
          >
            {searchable && (
              <input
                className={styles.selectSearch}
                type="search"
                value={searchQuery}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                aria-controls={`${id}-list`}
                aria-activedescendant={focusedIndex >= 0 ? `${id}-option-${focusedIndex}` : undefined}
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                  if (event.key !== ' ') handleKeyDown(event)
                }}
                onChange={(event) => {
                  const query = event.target.value
                  setSearchQuery(query)
                  onSearch?.(query)
                  setFocusedIndex(-1)
                }}
              />
            )}
            <div
              role="listbox"
              id={`${id}-list`}
              aria-label={ariaLabel || (typeof label === 'string' ? label : placeholder)}
            >
              {filteredOptions.map((option, index) => (
                <div
                  id={`${id}-option-${index}`}
                  key={option.value}
                  className={clsx(styles.selectOption, {
                    [styles.selectOptionSelected]: isSelected(option.value),
                    [styles.selectOptionFocused]: index === focusedIndex,
                  })}
                  onClick={() => handleSelect(option.value)}
                  role="option"
                  aria-selected={isSelected(option.value)}
                  tabIndex={-1}
                  onMouseDown={(event) => event.preventDefault()}
                >
                  {option.label}
                </div>
              ))}
            </div>
            {filteredOptions.length === 0 && <div className={styles.selectEmpty}>{noOptionsMessage}</div>}
          </div>,
          document.body
        )}
      {isError && (
        <span id={`${id}-error`} className="error">
          {errorMessage}
        </span>
      )}
    </div>
  )
}

export default Select
export type { SelectProps, SelectOptions }
