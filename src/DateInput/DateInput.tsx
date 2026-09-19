import { ChangeEvent, forwardRef, InputHTMLAttributes, ReactNode, useRef, useState } from 'react'

import { clsx } from 'clsx'
import { CalendarDays } from 'lucide-react'

import styles from './DateInput.module.scss'

type DateInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'children' | 'type'> & {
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
      value,
      defaultValue,
      onChange,
      ...props
    },
    forwardedRef
  ) => {
    const inputRef = useRef<HTMLInputElement>(null)

    const [internalValue, setInternalValue] = useState(defaultValue?.toString() ?? '')

    const setInputRef = (node: HTMLInputElement | null) => {
      inputRef.current = node

      if (typeof forwardedRef === 'function') {
        forwardedRef(node)
      } else if (forwardedRef) {
        forwardedRef.current = node
      }
    }

    const currentValue = value !== undefined ? value.toString() : internalValue

    const hasValue = currentValue.length > 0

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
      if (value === undefined) {
        setInternalValue(event.target.value)
      }

      onChange?.(event)
    }

    type InputWithPicker = HTMLInputElement & {
      showPicker?: () => void
    }

    const openPicker = () => {
      const input = inputRef.current as InputWithPicker | null

      if (!input) return

      input.focus()

      if (typeof input.showPicker === 'function') {
        input.showPicker()
      } else {
        input.click()
      }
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
          {!hasValue && <span className={styles.datePlaceholder}>{placeholder}</span>}

          <input
            {...props}
            id={id}
            ref={setInputRef}
            type="date"
            value={value}
            defaultValue={defaultValue}
            onChange={handleChange}
            required={required}
            aria-invalid={isError}
            className={clsx(styles.input, styles.dateInput, inputClassName, {
              [styles.dateInputEmpty]: !hasValue,
              [styles.inputError]: isError,
              [styles.inputSuccess]: isSuccess && !isError,
            })}
          />

          <button type="button" className={styles.datePickerButton} onClick={openPicker} aria-label="Open calendar">
            <CalendarDays size={18} />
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
export type { DateInputProps }
