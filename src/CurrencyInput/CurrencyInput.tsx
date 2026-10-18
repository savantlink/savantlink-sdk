import { forwardRef, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, ClipboardEvent, CompositionEvent, KeyboardEvent } from 'react'

import { clsx } from 'clsx'

import styles from './CurrencyInput.module.scss'
import {
  assertDecimalScale,
  formatCurrencyInput,
  getCurrencyCaret,
  getCurrencySymbol,
  getCurrencyValidationMessage,
  getNumericValue,
  normalizeCurrencyValue,
  parseCurrencyInput,
  parseCurrencyPaste,
} from './format'
import type { CurrencyInputProps } from './types'

import Input from '@/Input'

const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

const CurrencyInput = forwardRef<HTMLInputElement, CurrencyInputProps>(
  (
    {
      value,
      defaultValue,
      onChange,
      currency = 'NGN',
      decimalScale = 2,
      allowNegative = false,
      size = 'md',
      min,
      max,
      error,
      isError,
      errorMessage,
      id,
      name,
      form,
      disabled,
      readOnly,
      className,
      inputClassName,
      hint,
      hintId,
      errorId,
      onPaste,
      onKeyDown,
      onCompositionStart,
      onCompositionEnd,
      inputMode = 'decimal',
      'aria-describedby': describedBy,
      ...props
    },
    ref
  ) => {
    assertDecimalScale(decimalScale)
    const generatedId = useId()
    const inputId = id ?? `currency-${generatedId}`
    const currencyId = `${inputId}-currency`
    const resolvedHintId = hintId ?? `${inputId}-hint`
    const resolvedErrorId = errorId ?? `${inputId}-error`
    const inputRef = useRef<HTMLInputElement>(null)
    const selection = useRef<{ start: number; end: number } | null>(null)
    const composing = useRef(false)
    const [composition, setComposition] = useState<string | null>(null)
    const [edit, setEdit] = useState(() => ({ raw: normalizeCurrencyValue(defaultValue, decimalScale, allowNegative) }))
    const controlled = value !== undefined
    // Numeric parents cannot echo a trailing decimal or zero, so retain equivalent drafts.
    const numericDraft =
      (typeof value === 'number' && getNumericValue(edit.raw) === value) || (value === null && edit.raw === '-')
    const raw = normalizeCurrencyValue(controlled && !numericDraft ? value : edit.raw, decimalScale, allowNegative)
    const formatted = formatCurrencyInput(raw)
    const symbol = useMemo(() => getCurrencySymbol(currency), [currency])
    const validationMessage = getCurrencyValidationMessage(raw, min, max)
    const message = (typeof error === 'string' ? error : errorMessage) || validationMessage
    const invalid = Boolean(error || isError || validationMessage)

    useImperativeHandle(ref, () => inputRef.current as HTMLInputElement)

    useClientLayoutEffect(() => {
      const input = inputRef.current
      input?.setCustomValidity(invalid ? message || 'Enter a valid amount.' : '')
      if (input && selection.current && document.activeElement === input) {
        input.setSelectionRange(selection.current.start, selection.current.end)
      }
      selection.current = null
    })

    useEffect(() => {
      const currentForm = inputRef.current?.form
      let mounted = true
      const reset = (event: Event) => {
        Promise.resolve().then(() => {
          if (mounted && !event.defaultPrevented && !controlled) {
            setEdit({ raw: normalizeCurrencyValue(defaultValue, decimalScale, allowNegative) })
          }
        })
      }
      currentForm?.addEventListener('reset', reset)
      return () => {
        mounted = false
        currentForm?.removeEventListener('reset', reset)
      }
    }, [controlled, defaultValue, decimalScale, allowNegative, form])

    const applyEdit = (text: string, start: number, end = start) => {
      const next = parseCurrencyInput(text, decimalScale, allowNegative)
      if (next === null) {
        // Restore the DOM even when an invalid edit leaves the React value unchanged.
        const caret = Math.max(0, start - Math.max(0, text.length - formatted.length))
        selection.current = { start: caret, end: caret }
        if (inputRef.current) inputRef.current.value = formatted
        setEdit((previous) => ({ ...previous }))
        return
      }
      const nextFormatted = formatCurrencyInput(next)
      selection.current = {
        start: getCurrencyCaret(text, start, nextFormatted),
        end: getCurrencyCaret(text, end, nextFormatted),
      }
      setEdit({ raw: next })
      if (next !== raw) onChange?.(next, getNumericValue(next))
    }

    const change = (event: ChangeEvent<HTMLInputElement>) => {
      if (disabled || readOnly) return
      const input = event.currentTarget
      if (composing.current) {
        setComposition(input.value)
        return
      }
      applyEdit(input.value, input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length)
    }

    const paste = (event: ClipboardEvent<HTMLInputElement>) => {
      onPaste?.(event)
      if (event.defaultPrevented || disabled || readOnly) return
      event.preventDefault()
      const pasted = parseCurrencyPaste(
        event.clipboardData.getData('text'),
        currency,
        symbol,
        decimalScale,
        allowNegative
      )
      if (pasted === null) return
      const input = event.currentTarget
      const start = input.selectionStart ?? formatted.length
      const end = input.selectionEnd ?? start
      applyEdit(`${formatted.slice(0, start)}${pasted}${formatted.slice(end)}`, start + pasted.length)
    }

    const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(event)
      if (
        event.defaultPrevented ||
        disabled ||
        readOnly ||
        composing.current ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return
      const input = event.currentTarget
      const start = input.selectionStart ?? 0
      if (start !== input.selectionEnd) return
      // Treat separators as formatting, so a single deletion still removes a digit.
      if (event.key === 'Backspace' && start > 1 && formatted[start - 1] === ',') {
        event.preventDefault()
        applyEdit(formatted.slice(0, start - 2) + formatted.slice(start), start - 2)
      } else if (event.key === 'Delete' && formatted[start] === ',') {
        event.preventDefault()
        applyEdit(formatted.slice(0, start) + formatted.slice(start + 2), start)
      }
    }

    const compositionEnd = (event: CompositionEvent<HTMLInputElement>) => {
      composing.current = false
      setComposition(null)
      const input = event.currentTarget
      if (!disabled && !readOnly) applyEdit(input.value, input.selectionStart ?? input.value.length)
      onCompositionEnd?.(event)
    }

    return (
      <>
        <Input
          {...props}
          id={inputId}
          ref={inputRef}
          form={form}
          type="text"
          inputMode={inputMode}
          value={composition ?? formatted}
          disabled={disabled}
          readOnly={readOnly}
          className={clsx(styles.currencyInput, styles[size], { [styles.disabled]: disabled }, className)}
          inputClassName={clsx(styles.amount, inputClassName)}
          icon={
            <span className={styles.prefix} aria-hidden="true">
              {symbol}
            </span>
          }
          hint={hint}
          hintId={resolvedHintId}
          isError={invalid}
          errorMessage={message}
          errorId={resolvedErrorId}
          aria-invalid={invalid || props['aria-invalid']}
          aria-describedby={[currencyId, hint && resolvedHintId, invalid && message && resolvedErrorId, describedBy]
            .filter(Boolean)
            .join(' ')}
          onChange={change}
          onPaste={paste}
          onKeyDown={keyDown}
          onCompositionStart={(event) => {
            composing.current = true
            setComposition(event.currentTarget.value)
            onCompositionStart?.(event)
          }}
          onCompositionEnd={compositionEnd}
        />
        <span id={currencyId} className={styles.currencyLabel}>
          {currency.toUpperCase()}
        </span>
        {name && <input type="hidden" name={name} form={form} value={raw} disabled={disabled} />}
      </>
    )
  }
)

CurrencyInput.displayName = 'CurrencyInput'

export default CurrencyInput
