import { ComponentMeta, ComponentStory } from '@storybook/react'

import DateInput from './DateInput'

export default {
  title: 'Atoms/DateInput',
  component: DateInput,
  parameters: {
    docs: {
      description: {
        component: 'Date input component with calendar picker support',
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
    min: {
      type: 'string',
      description: 'Minimum selectable date in YYYY-MM-DD format',
    },
    max: {
      type: 'string',
      description: 'Maximum selectable date in YYYY-MM-DD format',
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

export const WithDateRange = Template.bind({})
WithDateRange.args = {
  min: '2026-09-01',
  max: '2026-09-30',
  hint: 'Select a date between 1 Sep and 30 Sep 2026',
}
