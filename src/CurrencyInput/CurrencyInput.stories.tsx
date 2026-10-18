import { useState } from 'react'
import type { CSSProperties } from 'react'

import { ComponentMeta, ComponentStory } from '@storybook/react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'

import CurrencyInput from './CurrencyInput'
import type { CurrencyInputProps } from './types'

import Button from '@/Button'
import Select from '@/Select'
import Toggle from '@/Toggle'
import Typography from '@/Typography'

export default {
  title: 'Molecules/CurrencyInput',
  component: CurrencyInput,
  args: {
    label: 'Amount',
    currency: 'NGN',
    placeholder: '0.00',
    decimalScale: 2,
    hint: 'Enter an amount. Thousands separators are added automatically.',
  },
  parameters: {
    docs: {
      description: {
        component:
          'A formatted currency input built on Input. onChange(rawValue, valueAsNumber) emits an exact decimal string with no currency symbol or grouping separators. Empty input emits ("", null). Use Controller with React Hook Form; use the string for exact monetary values, or convert it in your validation schema.',
      },
    },
  },
  argTypes: {
    size: { control: 'select', options: ['sm', 'md', 'lg'] },
    currency: { control: 'select', options: ['NGN', 'USD', 'GBP', 'EUR', 'JPY'] },
    decimalScale: { control: { type: 'number', min: 0, max: 20 } },
    onChange: { action: 'amount changed' },
  },
} as ComponentMeta<typeof CurrencyInput>

const Playground = (args: CurrencyInputProps) => {
  const [value, setValue] = useState('100000')
  const [currency, setCurrency] = useState(args.currency ?? 'NGN')
  const [disabled, setDisabled] = useState(false)
  const [error, setError] = useState(false)

  return (
    <div style={{ display: 'grid', gap: '1rem', maxWidth: '36rem', width: '100%' }}>
      <CurrencyInput
        {...args}
        value={value}
        currency={currency}
        disabled={disabled || args.disabled}
        error={error ? 'Please check this amount.' : args.error}
        onChange={(raw, numeric) => {
          setValue(raw)
          args.onChange?.(raw, numeric)
        }}
      />
      <Select
        label="Currency"
        value={currency}
        options={[
          { label: 'NGN — ₦', value: 'NGN' },
          { label: 'USD — $', value: 'USD' },
          { label: 'GBP — £', value: 'GBP' },
          { label: 'EUR — €', value: 'EUR' },
        ]}
        onChange={(next) => setCurrency(String(next ?? 'NGN'))}
      />
      <div>
        <Typography variant="small">Value sent to form</Typography>
        <Typography weight="bold">{value === '' ? '(empty string)' : value}</Typography>
      </div>
      <Toggle label="Disabled" checked={disabled} onChange={setDisabled} />
      <Toggle label="Show validation error" checked={error} onChange={setError} />
      <Button
        skin="outline"
        onClick={() => {
          setValue('100000')
          setCurrency('NGN')
          setDisabled(false)
          setError(false)
        }}
      >
        Reset
      </Button>
    </div>
  )
}

export const Basic: ComponentStory<typeof CurrencyInput> = (args) => <Playground {...args} />

const Template: ComponentStory<typeof CurrencyInput> = (args) => <CurrencyInput {...args} />

export const DecimalInput = Template.bind({})
DecimalInput.args = { defaultValue: '12500.00', decimalScale: 2 }

export const HigherPrecision = Template.bind({})
HigherPrecision.args = { defaultValue: '1234.5000', decimalScale: 4 }

export const WholeAmounts = Template.bind({})
WholeAmounts.args = { defaultValue: '12500', currency: 'JPY', decimalScale: 0 }

export const NegativeAmounts = Template.bind({})
NegativeAmounts.args = { defaultValue: '-1250.50', allowNegative: true }

export const DifferentCurrencies = () => (
  <div style={{ display: 'grid', gap: '1rem', maxWidth: '30rem' }}>
    {['NGN', 'USD', 'GBP', 'EUR'].map((currency) => (
      <CurrencyInput key={currency} label={`${currency} amount`} currency={currency} defaultValue="100000.50" />
    ))}
  </div>
)

export const Sizes = () => (
  <div style={{ display: 'grid', gap: '1rem', maxWidth: '30rem' }}>
    {(['sm', 'md', 'lg'] as const).map((size) => (
      <CurrencyInput key={size} label={`Size ${size}`} size={size} defaultValue="1250.00" />
    ))}
  </div>
)

export const Disabled = Template.bind({})
Disabled.args = { defaultValue: '100000', disabled: true }

export const WithError = Template.bind({})
WithError.args = { defaultValue: '50', error: 'Amount must be at least ₦100.' }

export const WithBounds = Template.bind({})
WithBounds.args = {
  min: 100,
  max: 100000,
  hint: 'Enter an amount from 100 to 100,000. Out-of-range amounts remain editable.',
}

export const DarkTheme = () => (
  <div
    style={
      {
        '--color-light': '#1b1b1b',
        '--color-light-off': '#242424',
        '--color-gray-light': '#333333',
        '--color-gray-dark': '#cccccc',
        '--color-gray-darkest': '#f5f5f5',
        '--color-primary-lighter': '#555555',
        padding: '1.5rem',
        maxWidth: '32rem',
        background: 'var(--color-light)',
      } as CSSProperties
    }
  >
    <CurrencyInput label="Amount" currency="NGN" defaultValue="100000.00" />
  </div>
)

const schema = z.object({
  amount: z
    .string()
    .min(1, 'Amount is required.')
    .regex(/^\d+(?:\.\d{0,2})?$/, 'Enter a valid amount.')
    .refine((value) => Number(value) >= 100, 'Amount must be at least 100.')
    .transform(Number),
})

export const ReactHookForm = () => {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<{ amount: string }>({
    defaultValues: { amount: '' },
  })
  const [submitted, setSubmitted] = useState<number | null>(null)

  return (
    <form
      noValidate
      style={{ display: 'grid', gap: '1rem', maxWidth: '30rem' }}
      onSubmit={handleSubmit((values) => {
        const result = schema.safeParse(values)
        if (result.success) setSubmitted(result.data.amount)
      })}
    >
      <Controller<{ amount: string }, 'amount'>
        name="amount"
        control={control}
        rules={{
          validate: (value) => {
            const result = schema.safeParse({ amount: value })
            return result.success || result.error.issues[0].message
          },
        }}
        render={({ field }) => (
          <CurrencyInput {...field} label="Amount" required currency="NGN" error={errors.amount?.message} />
        )}
      />
      <Button type="submit">Submit</Button>
      <Button
        type="button"
        skin="outline"
        onClick={() => {
          reset()
          setSubmitted(null)
        }}
      >
        Reset form
      </Button>
      {submitted !== null && <Typography role="status">Validated numeric amount: {submitted}</Typography>}
    </form>
  )
}
