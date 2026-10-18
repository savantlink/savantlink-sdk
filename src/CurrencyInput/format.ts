import { Decimal } from 'decimal.js-light'

export const assertDecimalScale = (decimalScale: number) => {
  if (!Number.isInteger(decimalScale) || decimalScale < 0 || decimalScale > 20) {
    throw new RangeError('CurrencyInput decimalScale must be an integer between 0 and 20')
  }
}

const normalizeDecimal = (value: string) => {
  const negative = value.startsWith('-')
  const unsigned = negative ? value.slice(1) : value
  const [integer, fraction] = unsigned.split('.')
  const digits = integer.replace(/^0+(?=\d)/, '') || (fraction !== undefined ? '0' : '')
  return `${negative ? '-' : ''}${digits}${fraction !== undefined ? `.${fraction}` : ''}`
}

/** Returns null for a rejected edit, distinct from the valid empty string. */
export const parseCurrencyInput = (value: string, decimalScale: number, allowNegative: boolean): string | null => {
  const raw = value.replace(/,/g, '')
  if (!(allowNegative ? /^-?\d*(?:\.\d*)?$/ : /^\d*(?:\.\d*)?$/).test(raw)) return null
  const fraction = raw.split('.')[1]
  if (fraction !== undefined && (decimalScale === 0 || fraction.length > decimalScale)) return null
  return normalizeDecimal(raw)
}

/** String operations keep draft decimals and large monetary values exact. */
export const formatCurrencyInput = (raw: string): string => {
  const [integer, fraction] = raw.split('.')
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return fraction === undefined ? grouped : `${grouped}.${fraction}`
}

export const normalizeCurrencyValue = (
  value: string | number | null | undefined,
  decimalScale: number,
  allowNegative: boolean
): string => {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'number' && !Number.isFinite(value)) return ''
  const text =
    typeof value === 'number'
      ? value.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: decimalScale })
      : value
  const parsed = parseCurrencyInput(text, 20, allowNegative)
  if (parsed === null) return ''
  const [integer, fraction] = parsed.split('.')
  return fraction === undefined || decimalScale === 0 ? integer : `${integer}.${fraction.slice(0, decimalScale)}`
}

export const getCurrencySymbol = (currency: string): string => {
  try {
    return (
      new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
        .formatToParts(0)
        .find((part) => part.type === 'currency')?.value ?? currency
    )
  } catch {
    return currency
  }
}

export const getNumericValue = (raw: string): number | null =>
  raw === '' || raw === '-' || !Number.isFinite(Number(raw)) ? null : Number(raw)

export const getCurrencyValidationMessage = (raw: string, min?: number, max?: number): string => {
  if (raw === '') return '' // The native required constraint handles empty inputs.
  if (raw === '-') return 'Enter a valid amount.'
  const numeric = new Decimal(raw)
  if (min !== undefined && numeric.lessThan(min)) return `Amount must be at least ${min}.`
  if (max !== undefined && numeric.greaterThan(max)) return `Amount must be at most ${max}.`
  return ''
}

/** Match a caret to raw characters rather than grouping separators. */
export const getCurrencyCaret = (edited: string, caret: number, formatted: string): number => {
  const candidate = edited.replace(/,/g, '')
  const signLength = candidate.startsWith('-') ? 1 : 0
  const unsigned = candidate.slice(signLength)
  const integer = unsigned.split('.')[0]
  const removedZeros = integer.length - integer.replace(/^0+(?=\d)/, '').length
  let remaining = edited.slice(0, caret).replace(/,/g, '').length
  remaining -= Math.min(removedZeros, Math.max(0, remaining - signLength))
  if (integer === '' && unsigned.includes('.') && remaining >= signLength) remaining++
  if (!remaining) return 0
  for (let index = 0; index < formatted.length; index++) {
    if (formatted[index] !== ',') remaining--
    if (remaining <= 0) return index + 1
  }
  return formatted.length
}

export const parseCurrencyPaste = (
  text: string,
  currency: string,
  symbol: string,
  decimalScale: number,
  allowNegative: boolean
): string | null => {
  let amount = text.trim()
  const negative = amount.startsWith('-')
  if (negative) amount = amount.slice(1).trim()
  // Strip only currency affixes, so arbitrary text embedded in an amount stays invalid.
  for (const affix of [currency, symbol]) {
    if (!affix) continue
    if (amount.toUpperCase().startsWith(affix.toUpperCase())) amount = amount.slice(affix.length).trim()
    if (amount.toUpperCase().endsWith(affix.toUpperCase())) amount = amount.slice(0, -affix.length).trim()
  }
  if (amount.includes(',') && !/^-?\d{1,3}(?:,\d{3})+(?:\.\d*)?$/.test(amount)) return null
  return parseCurrencyInput(`${negative ? '-' : ''}${amount}`, decimalScale, allowNegative)
}
