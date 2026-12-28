import { useState } from 'react'

import { ComponentMeta, ComponentStory } from '@storybook/react'

import DateInput from '.'

export default {
  title: 'Atoms/DateInput',
  component: DateInput,
  parameters: {
    docs: {
      description: {
        component: 'Date input component with single date and date range picker support',
      },
    },
  },
  args: {
    id: 'test-date-input',
    label: 'Date',
    required: true,
    placeholder: 'Select date',
  },
  argTypes: {
    label: {
      type: 'string',
    },
    hint: {
      type: 'string',
    },
    isError: {
      type: 'boolean',
    },
    isSuccess: {
      type: 'boolean',
    },
    errorMessage: {
      type: 'string',
    },
    placeholder: {
      type: 'string',
    },
    disabled: {
      type: 'boolean',
    },
    required: {
      type: 'boolean',
    },
    mode: {
      control: 'select',
      options: ['single', 'range'],
    },
    min: {
      type: 'string',
      description: 'Minimum selectable date in YYYY-MM-DD format',
    },
    max: {
      type: 'string',
      description: 'Maximum selectable date in YYYY-MM-DD format',
    },
    startDate: {
      type: 'string',
      description: 'Start date for range mode in YYYY-MM-DD format',
    },
    endDate: {
      type: 'string',
      description: 'End date for range mode in YYYY-MM-DD format',
    },
  },
} as ComponentMeta<typeof DateInput>

const Template: ComponentStory<typeof DateInput> = (args) => {
  return <DateInput {...args} />
}

export const Default = Template.bind({})

export const WithValue = Template.bind({})
WithValue.args = {
  value: '2026-09-19',
}

export const WithHint = Template.bind({})
WithHint.args = {
  hint: 'Select the date for this transaction',
}

export const WithError = Template.bind({})
WithError.args = {
  isError: true,
  errorMessage: 'Please select a valid date',
}

export const WithSuccess = Template.bind({})
WithSuccess.args = {
  value: '2026-09-19',
  isSuccess: true,
}

export const Disabled = Template.bind({})
Disabled.args = {
  disabled: true,
}

export const WithDateRange = () => {
  const [range, setRange] = useState({
    startDate: '2026-09-01',
    endDate: '2026-09-30',
  })

  return (
    <DateInput
      id="date-range"
      label="Date Range"
      mode="range"
      startDate={range.startDate}
      endDate={range.endDate}
      onRangeChange={setRange}
      placeholder="Select date range"
    />
  )
}
