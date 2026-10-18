import { createRef, useState } from 'react'

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useController, useForm } from 'react-hook-form'
import { z } from 'zod'

import CurrencyInput from './CurrencyInput'
import type { CurrencyInputProps } from './types'

const Controlled = ({ initial = '', ...props }: CurrencyInputProps & { initial?: string }) => {
  const [value, setValue] = useState(initial)
  return (
    <CurrencyInput
      {...props}
      label="Amount"
      value={value}
      onChange={(raw, numeric) => {
        setValue(raw)
        props.onChange?.(raw, numeric)
      }}
    />
  )
}

const edit = (input: HTMLInputElement, value: string, caret = value.length) => {
  input.focus()
  fireEvent.change(input, { target: { value, selectionStart: caret, selectionEnd: caret } })
}

const paste = (input: HTMLInputElement, text: string) => {
  input.focus()
  fireEvent.paste(input, { clipboardData: { getData: () => text } })
}

test('renders a separate currency prefix, native props, accessible label, hint, and forwarded ref', () => {
  const ref = createRef<HTMLInputElement>()
  render(<CurrencyInput ref={ref} label="Amount" hint="Enter your total" placeholder="0.00" autoComplete="off" />)
  const input = screen.getByRole('textbox', { name: 'Amount' }) as HTMLInputElement
  expect(ref.current).toBe(input)
  expect(input).toHaveAttribute('inputmode', 'decimal')
  expect(input).toHaveAttribute('autocomplete', 'off')
  expect(input).toHaveAttribute('placeholder', '0.00')
  expect(screen.getByText('₦')).toHaveAttribute('aria-hidden', 'true')
  const descriptions = input
    .getAttribute('aria-describedby')
    ?.split(' ')
    .map((id) => document.getElementById(id)?.textContent)
  expect(descriptions).toEqual(['NGN', 'Enter your total'])
})

test('controlled edits return raw strings and numeric values while retaining decimal drafts', () => {
  const onChange = jest.fn()
  render(<Controlled onChange={onChange} />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  for (const value of ['0', '0.', '0.0', '0.00', '12500.50']) edit(input, value)
  expect(onChange.mock.calls).toEqual([
    ['0', 0],
    ['0.', 0],
    ['0.0', 0],
    ['0.00', 0],
    ['12500.50', 12500.5],
  ])
  expect(input.value).toBe('12,500.50')
  edit(input, '')
  expect(onChange).toHaveBeenLastCalledWith('', null)
  expect(input.value).toBe('')
})

test('uncontrolled values submit raw form data and reset to their default', async () => {
  render(
    <form data-testid="form">
      <CurrencyInput name="amount" defaultValue="1000.50" />
    </form>
  )
  const input = screen.getByRole('textbox') as HTMLInputElement
  const form = screen.getByTestId('form') as HTMLFormElement
  expect(input.value).toBe('1,000.50')
  edit(input, '2500.00')
  expect(new FormData(form).get('amount')).toBe('2500.00')
  fireEvent.reset(form)
  await waitFor(() => expect(input.value).toBe('1,000.50'))
  expect(new FormData(form).get('amount')).toBe('1000.50')
})

test('external controlled updates, including zero and null, replace the display', () => {
  const { rerender } = render(<CurrencyInput value="1234.50" />)
  expect(screen.getByRole('textbox')).toHaveValue('1,234.50')
  rerender(<CurrencyInput value={0} />)
  expect(screen.getByRole('textbox')).toHaveValue('0')
  rerender(<CurrencyInput value={null} />)
  expect(screen.getByRole('textbox')).toHaveValue('')
})

test('controlled input does not accept an edit when the parent keeps the old value', () => {
  const onChange = jest.fn()
  render(<CurrencyInput value="1000" onChange={onChange} />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  edit(input, '2000')
  expect(input.value).toBe('1,000')
  expect(onChange).toHaveBeenCalledWith('2000', 2000)
})

test('numeric controlled parents retain decimal and negative drafts', () => {
  const NumericParent = () => {
    const [value, setValue] = useState<number | null>(0)
    return <CurrencyInput value={value} allowNegative onChange={(_, numeric) => setValue(numeric)} />
  }
  render(<NumericParent />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  for (const value of ['0.', '0.0', '0.00', '-', '-0.', '-0.00']) {
    edit(input, value)
    expect(input.value).toBe(value)
  }
})

test('inserting and deleting digits in the middle preserves the caret', () => {
  render(<Controlled initial="12345.00" />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  edit(input, '129,345.00', 3)
  expect(input.value).toBe('129,345.00')
  expect(input.selectionStart).toBe(3)
  edit(input, '12,345.00', 2)
  expect(input.value).toBe('12,345.00')
  expect(input.selectionStart).toBe(2)
  edit(input, '12,45.00', 3)
  expect(input.value).toBe('1,245.00')
  expect(input.selectionStart).toBe(3)
})

test.each([
  ['Backspace', 2, '234', 0],
  ['Delete', 1, '134', 1],
])('%s beside a grouping separator removes a digit in one action', (key, caret, expected, nextCaret) => {
  render(<CurrencyInput defaultValue="1234" />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  input.focus()
  input.setSelectionRange(Number(caret), Number(caret))
  fireEvent.keyDown(input, { key })
  expect(input.value).toBe(expected)
  expect(input.selectionStart).toBe(nextCaret)
})

test('pastes currency amounts and replaces a selection without moving the caret to the end', () => {
  const onChange = jest.fn()
  render(<CurrencyInput defaultValue="1234.50" onChange={onChange} />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  input.setSelectionRange(0, input.value.length)
  paste(input, '₦100,000.50')
  expect(input.value).toBe('100,000.50')
  expect(onChange).toHaveBeenLastCalledWith('100000.50', 100000.5)
  input.setSelectionRange(1, 3)
  paste(input, '25')
  expect(input.value).toBe('125,000.50')
  expect(input.selectionStart).toBe(3)
})

test.each(['abc', '12.3.4', '-12', '1.234', '1e3'])('rejects the invalid edit %s', (value) => {
  const onChange = jest.fn()
  render(<CurrencyInput defaultValue="1234.50" onChange={onChange} />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  edit(input, value)
  expect(input.value).toBe('1,234.50')
  expect(onChange).not.toHaveBeenCalled()
})

test('rejects invalid paste and preserves a large decimal string exactly', () => {
  const onChange = jest.fn()
  render(<CurrencyInput onChange={onChange} />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  paste(input, '₦12a3')
  expect(input.value).toBe('')
  expect(onChange).not.toHaveBeenCalled()
  paste(input, '₦9,007,199,254,740,993.50')
  expect(input.value).toBe('9,007,199,254,740,993.50')
  expect(onChange.mock.calls[0][0]).toBe('9007199254740993.50')
})

test('negative amounts and leading decimals remain editable when enabled', () => {
  const onChange = jest.fn()
  render(<CurrencyInput allowNegative onChange={onChange} />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  edit(input, '-')
  expect(input.value).toBe('-')
  expect(onChange).toHaveBeenLastCalledWith('-', null)
  edit(input, '-.')
  expect(input.value).toBe('-0.')
  edit(input, '-1000.00')
  expect(input.value).toBe('-1,000.00')
})

test('precision and currency are configurable without leaking symbols into the raw value', () => {
  const onChange = jest.fn()
  const { rerender } = render(<CurrencyInput currency="USD" decimalScale={4} onChange={onChange} />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  paste(input, '$1,250.5000')
  expect(input.value).toBe('1,250.5000')
  expect(onChange).toHaveBeenLastCalledWith('1250.5000', 1250.5)
  rerender(<CurrencyInput currency="JPY" decimalScale={0} />)
  expect(input.value).toBe('1,250')
  edit(input, '1250.1')
  expect(input.value).toBe('1,250')
})

test('bounds and required use native validity without blocking intermediate edits', () => {
  render(<CurrencyInput min={100} max={500} required />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  expect(input.checkValidity()).toBe(false)
  edit(input, '1')
  expect(input.value).toBe('1')
  expect(input.checkValidity()).toBe(false)
  expect(input.validationMessage).toContain('at least 100')
  edit(input, '100')
  expect(input.checkValidity()).toBe(true)
  edit(input, '501')
  expect(input.value).toBe('501')
  expect(input.checkValidity()).toBe(false)
  expect(input.validationMessage).toContain('at most 500')
})

test('disabled and read-only inputs cannot change; error and blur props are forwarded', () => {
  const onChange = jest.fn()
  const onBlur = jest.fn()
  const { rerender } = render(<CurrencyInput defaultValue="1000" disabled name="amount" onChange={onChange} />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  edit(input, '2000')
  expect(input).toBeDisabled()
  expect(input.value).toBe('1,000')
  expect(onChange).not.toHaveBeenCalled()
  rerender(<CurrencyInput defaultValue="1000" readOnly error="Invalid amount" onBlur={onBlur} />)
  paste(input, '2000')
  expect(input.value).toBe('1,000')
  expect(input).toHaveAttribute('aria-invalid', 'true')
  expect(screen.getByText('Invalid amount')).toBeInTheDocument()
  fireEvent.blur(input)
  expect(onBlur).toHaveBeenCalled()
})

test('composition defers validation until the edit is committed', () => {
  const onChange = jest.fn()
  render(<CurrencyInput onChange={onChange} />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  fireEvent.compositionStart(input)
  edit(input, 'あ')
  expect(onChange).not.toHaveBeenCalled()
  fireEvent.compositionEnd(input, { target: { value: '1000', selectionStart: 4 } })
  expect(input.value).toBe('1,000')
  expect(onChange).toHaveBeenCalledWith('1000', 1000)
})

const FormExample = ({ submitted }: { submitted: (amount: number) => void }) => {
  const { control, handleSubmit } = useForm<{ amount: string }>({ defaultValues: { amount: '' } })
  const schema = z
    .string()
    .min(1, 'Required')
    .refine((value) => Number(value) >= 100, 'Minimum 100')
    .transform(Number)
  const { field, fieldState } = useController<{ amount: string }, 'amount'>({
    name: 'amount',
    control,
    rules: {
      validate: (value) => {
        const result = schema.safeParse(value)
        return result.success || result.error.issues[0].message
      },
    },
  })
  return (
    <form noValidate onSubmit={handleSubmit((data) => submitted(schema.parse(data.amount)))}>
      <CurrencyInput {...field} label="Amount" error={fieldState.error?.message} />
      <button type="submit">Save</button>
    </form>
  )
}

test('React Hook Form validates raw values with Zod and submits a numeric amount', async () => {
  const submitted = jest.fn()
  render(<FormExample submitted={submitted} />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  edit(input, '50')
  fireEvent.click(screen.getByText('Save'))
  await screen.findByText('Minimum 100')
  expect(submitted).not.toHaveBeenCalled()
  edit(input, '1250.50')
  fireEvent.click(screen.getByText('Save'))
  await waitFor(() => expect(submitted).toHaveBeenCalledWith(1250.5))
})
