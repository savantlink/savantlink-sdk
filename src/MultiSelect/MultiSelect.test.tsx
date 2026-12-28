import { useState } from 'react'

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Controller, useForm } from 'react-hook-form'

import MultiSelect, { MultiSelectProps } from '.'

const options = [
  { label: 'Apple', value: 0 },
  { label: 'Banana', value: 1 },
  { label: 'Pineapple', value: 2 },
  { label: 'Unavailable', value: 3, disabled: true },
]
const Controlled = (props: Partial<MultiSelectProps<number>>) => {
  const [value, setValue] = useState<number[] | null>(props.value ?? null)
  return (
    <MultiSelect
      label="Fruit"
      options={options}
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next)
        props.onChange?.(next)
      }}
    />
  )
}
const open = () => fireEvent.click(screen.getByRole('button', { name: 'Fruit' }))

test('compact summary deduplicates values and never changes a controlled selection itself', () => {
  const onChange = jest.fn()
  render(<MultiSelect label="Fruit" options={options} value={[0, 1, 2, 2]} onChange={onChange} />)
  const trigger = screen.getByRole('button', { name: 'Fruit' })
  expect(trigger).toHaveTextContent('AppleBanana+1 more')
  open()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Apple' }))
  expect(onChange).toHaveBeenCalledWith([1, 2])
  expect(screen.getByRole('checkbox', { name: 'Apple' })).toBeChecked()
})

test('checkboxes preserve numeric zero and emit null when the last selection is removed', () => {
  const onChange = jest.fn()
  render(<Controlled onChange={onChange} />)
  open()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Apple' }))
  expect(onChange).toHaveBeenLastCalledWith([0])
  fireEvent.click(screen.getByRole('checkbox', { name: 'Apple' }))
  expect(onChange).toHaveBeenLastCalledWith(null)
  expect(onChange).toHaveBeenCalledTimes(2)
})

test('search and bulk actions affect matching enabled options while preserving other selections', () => {
  render(<Controlled searchable value={[1]} />)
  open()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: ' APPLE ' } })
  expect(screen.getAllByRole('checkbox')).toHaveLength(2)
  fireEvent.click(screen.getByRole('button', { name: 'Select matching' }))
  expect(screen.getByText('3 selected')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Deselect matching' }))
  expect(screen.getByText('1 selected')).toBeInTheDocument()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
  expect(screen.getByRole('checkbox', { name: 'Banana' })).toBeChecked()
  fireEvent.click(screen.getByRole('button', { name: 'Select all' }))
  expect(screen.getByRole('checkbox', { name: 'Unavailable' })).not.toBeChecked()
  expect(screen.getByRole('checkbox', { name: 'Unavailable' })).toBeDisabled()
})

test('clear all emits once and keeps the panel open; empty actions are disabled', () => {
  const onChange = jest.fn()
  render(<Controlled value={[0, 1]} onChange={onChange} />)
  open()
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(onChange).toHaveBeenCalledTimes(1)
  expect(onChange).toHaveBeenCalledWith(null)
  expect(screen.getByRole('group')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Clear all' })).toBeDisabled()
})

test('remote results retain selected labels and bulk select only loaded results', () => {
  const onSearch = jest.fn()
  const onChange = jest.fn()
  const { rerender } = render(
    <MultiSelect
      label="Fruit"
      options={options}
      value={[0]}
      onChange={onChange}
      searchable
      filterOptions={false}
      onSearch={onSearch}
    />
  )
  open()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'SKU-42' } })
  expect(onSearch).toHaveBeenCalledWith('SKU-42')
  rerender(
    <MultiSelect
      label="Fruit"
      options={[options[1]]}
      value={[0]}
      onChange={onChange}
      searchable
      filterOptions={false}
    />
  )
  expect(screen.getByRole('button', { name: 'Fruit' })).toHaveTextContent('Apple')
  expect(screen.getAllByRole('checkbox')).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: 'Select matching' }))
  expect(onChange).toHaveBeenCalledWith([0, 1])
})

test('selected metadata resolves values absent on initial remote load', () => {
  render(
    <MultiSelect
      label="Fruit"
      options={[]}
      selectedOptions={[options[0]]}
      value={[0]}
      onChange={jest.fn()}
      filterOptions={false}
    />
  )
  expect(screen.getByRole('button', { name: 'Fruit' })).toHaveTextContent('Apple')
  open()
  expect(screen.getByRole('button', { name: 'Select loaded' })).toBeDisabled()
  expect(screen.getByText('No options found')).toBeInTheDocument()
})

test('expanded tags have separate removal buttons and are not nested inside the trigger', () => {
  render(<Controlled value={[0, 1, 2]} displayMode="expanded" />)
  const remove = screen.getByRole('button', { name: 'Remove Banana' })
  expect(screen.getByRole('button', { name: 'Fruit' })).not.toContainElement(remove)
  fireEvent.click(remove)
  expect(screen.queryByRole('button', { name: 'Remove Banana' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Remove Apple' })).toBeInTheDocument()
})

test.each([{ disabled: true }, { readOnly: true }])('locked fields cannot open or remove selections: %p', (props) => {
  const onChange = jest.fn()
  render(<Controlled {...props} value={[0]} displayMode="expanded" onChange={onChange} />)
  open()
  fireEvent.click(screen.getByRole('button', { name: 'Remove Apple' }))
  expect(screen.queryByRole('group')).not.toBeInTheDocument()
  expect(onChange).not.toHaveBeenCalled()
})

test('keyboard typing is unaffected; Escape and Done restore focus; Tab can leave', () => {
  render(
    <>
      <Controlled searchable />
      <button type="button">Outside</button>
    </>
  )
  const trigger = screen.getByRole('button', { name: 'Fruit' })
  trigger.focus()
  userEvent.keyboard('{Enter}')
  const search = screen.getByRole('searchbox')
  expect(search).toHaveFocus()
  userEvent.type(search, 'apple pie')
  expect(search).toHaveValue('apple pie')
  userEvent.keyboard('{Escape}')
  expect(trigger).toHaveFocus()
  open()
  fireEvent.click(screen.getByRole('button', { name: 'Done' }))
  expect(trigger).toHaveFocus()
  open()
  screen.getByRole('button', { name: 'Done' }).focus()
  userEvent.tab()
  expect(screen.queryByRole('group')).not.toBeInTheDocument()
})

test('checkboxes toggle with Space and Enter and click outside dismisses', () => {
  render(<Controlled />)
  open()
  const apple = screen.getByRole('checkbox', { name: 'Apple' })
  apple.focus()
  userEvent.keyboard(' ')
  expect(apple).toBeChecked()
  userEvent.keyboard('{Enter}')
  expect(apple).not.toBeChecked()
  fireEvent.mouseDown(document.body)
  expect(screen.queryByRole('group')).not.toBeInTheDocument()
})

test('validation associations are unique across multiple instances', () => {
  render(
    <>
      <Controlled isError />
      <Controlled isError />
    </>
  )
  const triggers = screen.getAllByRole('button', { name: 'Fruit' })
  const ids = triggers.map((trigger) => trigger.getAttribute('aria-describedby'))
  expect(new Set(ids).size).toBe(2)
  ids.forEach((id) => expect(id && document.getElementById(id)).toHaveTextContent('This field is required'))
})

test('works with the existing react-hook-form Controller and validation', async () => {
  const submit = jest.fn()
  const Form = () => {
    const { control, handleSubmit } = useForm<{ fruit: number[] | null }>({ defaultValues: { fruit: null } })
    return (
      <form onSubmit={handleSubmit(submit)}>
        <Controller
          name="fruit"
          control={control}
          rules={{ required: true }}
          render={({ field, fieldState }) => (
            <MultiSelect
              label="Fruit"
              options={options}
              value={field.value}
              onChange={field.onChange}
              isError={fieldState.invalid}
            />
          )}
        />
        <button type="submit">Save</button>
      </form>
    )
  }
  render(<Form />)
  open()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Apple' }))
  fireEvent.click(screen.getByRole('button', { name: 'Done' }))
  userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(submit).toHaveBeenCalledWith({ fruit: [0] }, expect.anything()))
})

test('keeps popover inside the right viewport edge and opens above a low trigger', () => {
  render(<Controlled />)
  const trigger = screen.getByRole('button', { name: 'Fruit' })
  const root = trigger.parentElement?.parentElement
  if (!root) throw new Error('Missing field container')
  jest.spyOn(root, 'getBoundingClientRect').mockReturnValue({
    top: 700,
    bottom: 742,
    left: 900,
    right: 1200,
    width: 300,
    height: 42,
    x: 900,
    y: 700,
    toJSON: () => null,
  })
  open()
  const panel = screen.getByRole('group')
  expect(panel.style.top).toBe('')
  expect(window.innerHeight - Number.parseFloat(panel.style.bottom)).toBeLessThan(700)
  expect(Number.parseFloat(panel.style.left) + Number.parseFloat(panel.style.width)).toBeLessThanOrEqual(
    window.innerWidth - 8
  )
  expect(within(panel).getByRole('button', { name: 'Done' })).toBeInTheDocument()
})
