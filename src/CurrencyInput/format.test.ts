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

describe('currency formatting', () => {
  test.each([
    ['', ''],
    ['0.', '0.'],
    ['100000', '100,000'],
    ['1250.00', '1,250.00'],
    ['-100000.50', '-100,000.50'],
    ['9007199254740993.50', '9,007,199,254,740,993.50'],
  ])('formats %s without changing the decimal string', (raw, formatted) => {
    expect(formatCurrencyInput(raw)).toBe(formatted)
  })

  test.each([
    ['NGN', '₦'],
    ['USD', '$'],
    ['GBP', '£'],
    ['EUR', '€'],
  ])('resolves %s to %s', (code, symbol) => {
    expect(getCurrencySymbol(code)).toBe(symbol)
  })

  test('accepts numeric props, empty values, leading decimals, and configurable precision', () => {
    expect(normalizeCurrencyValue(100000, 2, false)).toBe('100000')
    expect(normalizeCurrencyValue(1e-7, 8, false)).toBe('0.0000001')
    expect(normalizeCurrencyValue(null, 2, false)).toBe('')
    expect(parseCurrencyInput('.', 2, false)).toBe('0.')
    expect(parseCurrencyInput('-.', 2, true)).toBe('-0.')
    expect(parseCurrencyInput('00125.00', 2, false)).toBe('125.00')
    expect(parseCurrencyInput('125.0000', 4, false)).toBe('125.0000')
    expect(parseCurrencyInput('125.0000', 2, false)).toBeNull()
    expect(parseCurrencyInput('125.', 0, false)).toBeNull()
  })

  test.each(['abc', '12e3', '1.2.3', '+12', '-12', '1 234', '100%'])('rejects invalid input %s', (value) => {
    expect(parseCurrencyInput(value, 2, false)).toBeNull()
  })

  test('allows the negative draft only when enabled', () => {
    expect(parseCurrencyInput('-', 2, true)).toBe('-')
    expect(parseCurrencyInput('-1250.50', 2, true)).toBe('-1250.50')
    expect(getNumericValue('-')).toBeNull()
    expect(getNumericValue('')).toBeNull()
    expect(getNumericValue('0.')).toBe(0)
  })

  test.each([-1, 1.5, 21, Number.NaN])('rejects invalid decimalScale %s', (scale) => {
    expect(() => assertDecimalScale(scale)).toThrow(RangeError)
  })
})

describe('pasting and caret mapping', () => {
  test.each(['₦100,000.50', 'NGN 100,000.50', '100,000.50 NGN', '  ₦ 100,000.50  '])('parses %s', (text) => {
    expect(parseCurrencyPaste(text, 'NGN', '₦', 2, false)).toBe('100000.50')
  })

  test.each(['NGN 10a0', '1,00.00', '₦1.234', '₦1.2.3', '-₦100', '₦10₦0', 'Infinity'])('rejects pasted %s', (text) => {
    expect(parseCurrencyPaste(text, 'NGN', '₦', 2, false)).toBeNull()
  })

  test('parses signed currency amounts when enabled', () => {
    expect(parseCurrencyPaste('-₦1,000.50', 'NGN', '₦', 2, true)).toBe('-1000.50')
    expect(parseCurrencyPaste('₦-1,000.50', 'NGN', '₦', 2, true)).toBe('-1000.50')
  })

  test.each([
    ['1000', 4, '1,000', 5],
    ['129,345.00', 3, '129,345.00', 3],
    ['12,45.00', 3, '1,245.00', 3],
    ['1,234.50', 7, '1,234.50', 7],
    ['0001', 4, '1', 1],
    ['.5', 1, '0.5', 2],
    ['.50', 0, '0.50', 1],
    ['-.50', 1, '-0.50', 2],
    ['0123', 1, '123', 0],
  ])('keeps the caret anchored in %s', (edited, caret, formatted, expected) => {
    expect(getCurrencyCaret(edited, caret, formatted)).toBe(expected)
  })
})

test('bounds are inclusive and leave intermediate edits possible', () => {
  expect(getCurrencyValidationMessage('', 100, 500)).toBe('')
  expect(getCurrencyValidationMessage('10', 100, 500)).toContain('at least 100')
  expect(getCurrencyValidationMessage('100', 100, 500)).toBe('')
  expect(getCurrencyValidationMessage('500', 100, 500)).toBe('')
  expect(getCurrencyValidationMessage('501', 100, 500)).toContain('at most 500')
  expect(getCurrencyValidationMessage('-', -100)).toBe('Enter a valid amount.')
  expect(getCurrencyValidationMessage('1.0100000000000001', undefined, 1.01)).toContain('at most 1.01')
  expect(getCurrencyValidationMessage('9007199254740993.50', 9007199254740994)).toContain('at least')
})
