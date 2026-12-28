import type { InputProps } from '../Input'

export type CurrencyInputValue = string | number | null
export type CurrencyInputSize = 'sm' | 'md' | 'lg'

export type CurrencyInputProps = Omit<
  InputProps,
  'type' | 'value' | 'defaultValue' | 'onChange' | 'size' | 'min' | 'max' | 'step' | 'pattern' | 'icon' | 'trailingIcon'
> & {
  /** An unformatted decimal string is recommended to retain decimal points and trailing zeros. */
  value?: CurrencyInputValue
  defaultValue?: CurrencyInputValue
  /** Empty input emits ('', null); a standalone negative sign emits ('-', null). */
  onChange?: (rawValue: string, valueAsNumber: number | null) => void
  /** ISO 4217 code. Symbols use Intl's narrow currency display. Defaults to NGN. */
  currency?: string
  size?: CurrencyInputSize
  /** Inclusive bounds. Values remain editable; out-of-range values fail native form validation. */
  min?: number
  max?: number
  /** Maximum fractional digits (0–20). Extra typed/pasted digits are rejected, never rounded. */
  decimalScale?: number
  allowNegative?: boolean
  /** Alias for the Input component's isError/errorMessage props. */
  error?: boolean | string
}
