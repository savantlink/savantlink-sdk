import { ChangeEvent, forwardRef, InputHTMLAttributes, ReactNode, useRef, useState } from 'react'

import { clsx } from 'clsx'
import { CalendarDays } from 'lucide-react'

import styles from './DateInput.module.scss'

type DateRangeValue = {
  startDate: string
  endDate: string
}

type DateInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'children' | 'type' | 'value' | 'defaultValue' | 'onChange'
> & {
  label?: string | ReactNode
  hint?: string
  errorMessage?: string
  isSuccess?: boolean
  isError?: boolean
  tooltip?: string
  className?: string
  labelClassName?: string
  inputClassName?: string
  hintClassName?: string
  errorClassName?: string
  required?: boolean
  placeholder?: string

  mode?: 'single' | 'range'

  // Single date
  value?: string
  defaultValue?: string
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void

  // Date range
  startDate?: string
  endDate?: string
  defaultStartDate?: string
  defaultEndDate?: string
  onRangeChange?: (value: DateRangeValue) => void
}

const formatDisplayDate = (date: string) => {
  if (!date) return ''

  const parsedDate = new Date(`${date}T00:00:00`)

  if (Number.isNaN(parsedDate.getTime())) return date

  return parsedDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

const DateInput = forwardRef<HTMLInputElement, DateInputProps>(
  (
    {
      id,
      label,
      hint,
      isError,
      isSuccess,
      errorMessage,
      tooltip,
      className,
      labelClassName,
      inputClassName,
      hintClassName,
      errorClassName,
      required = false,
      placeholder = 'Select date',
      mode = 'single',

      value,
      defaultValue,
      onChange,

      startDate,
      endDate,
      defaultStartDate = '',
      defaultEndDate = '',
      onRangeChange,

      min,
      max,
      disabled,
      ...props
    },
    forwardedRef
  ) => {
    const inputRef = useRef<HTMLInputElement>(null)
    const endInputRef = useRef<HTMLInputElement>(null)

    const [internalValue, setInternalValue] = useState(defaultValue ?? '')

    const [internalStartDate, setInternalStartDate] = useState(defaultStartDate)

    const [internalEndDate, setInternalEndDate] = useState(defaultEndDate)

    const setInputRef = (node: HTMLInputElement | null) => {
      inputRef.current = node

      if (typeof forwardedRef === 'function') {
        forwardedRef(node)
      } else if (forwardedRef) {
        forwardedRef.current = node
      }
    }

    const currentValue = value !== undefined ? value : internalValue

    const currentStartDate = startDate !== undefined ? startDate : internalStartDate

    const currentEndDate = endDate !== undefined ? endDate : internalEndDate

    const hasSingleValue = currentValue.length > 0

    const hasRangeValue = currentStartDate.length > 0 || currentEndDate.length > 0

    const hasCompleteRange = currentStartDate.length > 0 && currentEndDate.length > 0

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
      if (value === undefined) {
        setInternalValue(event.target.value)
      }

      onChange?.(event)
    }

    const openPicker = (element: HTMLInputElement | null = inputRef.current) => {
      const input = element as InputWithPicker | null

      if (!input || disabled) return

      input.focus()

      if (typeof input.showPicker === 'function') {
        input.showPicker()
      } else {
        input.click()
      }
    }

    const handleStartDateChange = (event: ChangeEvent<HTMLInputElement>) => {
      const newStartDate = event.target.value

      if (startDate === undefined) {
        setInternalStartDate(newStartDate)
      }

      let nextEndDate = currentEndDate

      // Reset end date if it is now before the start date.
      if (nextEndDate && newStartDate && nextEndDate < newStartDate) {
        nextEndDate = ''

        if (endDate === undefined) {
          setInternalEndDate('')
        }
      }

      onRangeChange?.({
        startDate: newStartDate,
        endDate: nextEndDate,
      })

      // Automatically open end-date picker after selecting start date.
      if (newStartDate) {
        requestAnimationFrame(() => {
          openPicker(endInputRef.current)
        })
      }
    }

    const handleEndDateChange = (event: ChangeEvent<HTMLInputElement>) => {
      const newEndDate = event.target.value

      if (endDate === undefined) {
        setInternalEndDate(newEndDate)
      }

      onRangeChange?.({
        startDate: currentStartDate,
        endDate: newEndDate,
      })
    }

    type InputWithPicker = HTMLInputElement & {
      showPicker?: () => void
    }

    // Start a new range from its first date. Only a range waiting for its end date continues with the
    // end picker, whose minimum is the start date, so earlier dates stay reachable.
    const openRangePicker = () => {
      if (currentStartDate && !currentEndDate) {
        openPicker(endInputRef.current)
        return
      }

      openPicker(inputRef.current)
    }

    const rangeDisplayValue = hasCompleteRange
      ? `${formatDisplayDate(currentStartDate)} - ${formatDisplayDate(currentEndDate)}`
      : currentStartDate
      ? `${formatDisplayDate(currentStartDate)} - Select end date`
      : ''

    if (mode === 'range') {
      return (
        <div title={tooltip} className={clsx(styles.inputWrapper, className)}>
          {label && (
            <label htmlFor={`${id}-start`} className={clsx(styles.label, labelClassName)}>
              {label}

              {required && <span className="asterick">*</span>}
            </label>
          )}

          <div className={styles.inputContainer}>
            <button
              type="button"
              disabled={disabled}
              className={clsx(styles.input, styles.rangeTrigger, inputClassName, {
                [styles.rangeTriggerEmpty]: !hasRangeValue,
                [styles.inputError]: isError,
                [styles.inputSuccess]: isSuccess && !isError,
              })}
              onClick={openRangePicker}
              aria-invalid={isError}
            >
              <span>{rangeDisplayValue || placeholder}</span>

              <CalendarDays size={16} />
            </button>

            <div className={styles.hiddenDateInputs}>
              <input
                {...props}
                id={`${id}-start`}
                ref={setInputRef}
                type="date"
                value={currentStartDate}
                min={min}
                max={max}
                disabled={disabled}
                required={required}
                onChange={handleStartDateChange}
                tabIndex={-1}
                aria-label="Start date"
              />

              <input
                {...props}
                id={`${id}-end`}
                ref={endInputRef}
                type="date"
                value={currentEndDate}
                min={currentStartDate || min}
                max={max}
                disabled={disabled}
                required={required}
                onChange={handleEndDateChange}
                tabIndex={-1}
                aria-label="End date"
              />
            </div>
          </div>

          {isError && <span className={clsx('error', errorClassName)}>{errorMessage}</span>}

          {hint && <span className={clsx('hint', hintClassName)}>{hint}</span>}
        </div>
      )
    }

    return (
      <div title={tooltip} className={clsx(styles.inputWrapper, className)}>
        {label && (
          <label htmlFor={id} className={clsx(styles.label, labelClassName)}>
            {label}

            {required && <span className="asterick">*</span>}
          </label>
        )}

        <div className={styles.inputContainer}>
          {!hasSingleValue && <span className={styles.datePlaceholder}>{placeholder}</span>}

          <input
            {...props}
            id={id}
            ref={setInputRef}
            type="date"
            value={currentValue}
            min={min}
            max={max}
            disabled={disabled}
            onChange={handleChange}
            required={required}
            aria-invalid={isError}
            className={clsx(styles.input, styles.dateInput, inputClassName, {
              [styles.dateInputEmpty]: !hasSingleValue,
              [styles.inputError]: isError,
              [styles.inputSuccess]: isSuccess && !isError,
            })}
          />

          <button
            type="button"
            disabled={disabled}
            className={styles.datePickerButton}
            onClick={() => openPicker()}
            aria-label="Open calendar"
          >
            <CalendarDays size={16} />
          </button>
        </div>

        {isError && <span className={clsx('error', errorClassName)}>{errorMessage}</span>}

        {hint && <span className={clsx('hint', hintClassName)}>{hint}</span>}
      </div>
    )
  }
)

DateInput.displayName = 'DateInput'

export default DateInput

export type { DateInputProps, DateRangeValue }
