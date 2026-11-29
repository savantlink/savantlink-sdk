import { fireEvent, render, screen } from '@testing-library/react'

import Select from '.'

const options = [
  { label: 'Aquafina Table Water 75cl', value: 'aquafina-75cl' },
  { label: 'Eva Water 50cl', value: 'eva-50cl' },
]

test.each([undefined, null, ''])('shows the placeholder for an empty selection (%p)', (value) => {
  const { rerender } = render(
    <Select placeholder="Count Reason" options={options} value={options[0].value} onChange={jest.fn()} />
  )
  expect(screen.getByRole('combobox')).toHaveTextContent(options[0].label)
  rerender(<Select placeholder="Count Reason" options={options} value={value} onChange={jest.fn()} />)
  expect(screen.getByRole('combobox')).toHaveTextContent('Count Reason')
  expect(screen.getByRole('combobox')).not.toHaveTextContent(options[0].label)
})

test('preserves the label of an explicit empty-string option', () => {
  render(
    <Select
      placeholder="Status"
      options={[{ label: 'All statuses', value: '' }, ...options]}
      value=""
      onChange={jest.fn()}
    />
  )
  expect(screen.getByRole('combobox')).toHaveTextContent('All statuses')
})

const search = (query: string, props: { filterOptions?: boolean } = {}) => {
  const onSearch = jest.fn()
  render(<Select searchable options={options} onChange={jest.fn()} onSearch={onSearch} {...props} />)
  fireEvent.click(screen.getByRole('combobox'))
  fireEvent.change(screen.getByLabelText('Search options'), { target: { value: query } })
  return onSearch
}

test('searchable options are filtered by label', () => {
  search('eva')
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Eva Water 50cl'])
})

test('options searched on the server are shown as given, even when the label does not contain the query', () => {
  // A SKU search: the server matched it, but the label does not contain it.
  const onSearch = search('SKU-0042', { filterOptions: false })
  expect(onSearch).toHaveBeenCalledWith('SKU-0042')
  expect(screen.getAllByRole('option')).toHaveLength(2)
})

test('zero-valued single selection displays its label and preserves numeric types', () => {
  const onChange = jest.fn()
  render(
    <Select
      label="Count"
      options={[
        { label: 'Zero', value: 0 },
        { label: 'One', value: 1 },
      ]}
      value={0}
      onChange={onChange}
    />
  )
  const trigger = screen.getByRole('combobox', { name: 'Count' })
  expect(trigger).toHaveTextContent('Zero')
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  fireEvent.keyDown(trigger, { key: 'Enter' })
  expect(onChange).toHaveBeenCalledWith(1)
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(trigger).toHaveFocus()
})

test.each([{ disabled: true }, { readOnly: true }])('single selection respects locked state %p', (props) => {
  const onChange = jest.fn()
  render(<Select {...props} options={options} onChange={onChange} />)
  fireEvent.click(screen.getByRole('combobox'))
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(onChange).not.toHaveBeenCalled()
})

test('Escape works from search and errors retain unique associations while open', () => {
  render(
    <>
      <Select label="First" searchable isError options={options} onChange={jest.fn()} />
      <Select label="Second" isError options={options} onChange={jest.fn()} />
    </>
  )
  const first = screen.getByRole('combobox', { name: 'First' })
  const second = screen.getByRole('combobox', { name: 'Second' })
  expect(first.getAttribute('aria-describedby')).not.toBe(second.getAttribute('aria-describedby'))
  fireEvent.click(first)
  const errorId = first.getAttribute('aria-describedby')
  expect(errorId && document.getElementById(errorId)).toHaveTextContent('This field is required')
  fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' })
  expect(first).toHaveFocus()
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
})

const placeTrigger = (top: number) =>
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    top,
    bottom: top + 42,
    left: 16,
    right: 216,
    width: 200,
    height: 42,
    x: 16,
    y: top,
    toJSON: () => ({}),
  })

test.each([
  ['below the trigger when there is room', 100, { top: '148px' }],
  ['above the trigger near the bottom of the viewport', window.innerHeight - 60, { bottom: '66px' }],
])('the list opens %s, outside clipping containers', (_, top, expected) => {
  const rect = placeTrigger(top)
  const { container } = render(
    <div style={{ overflow: 'hidden' }}>
      <Select label="Reason" options={options} onChange={jest.fn()} />
    </div>
  )
  fireEvent.click(screen.getByRole('combobox', { name: 'Reason' }))
  const panel = screen.getByRole('listbox').parentElement as HTMLElement
  expect(container).not.toContainElement(panel)
  expect(panel).toHaveStyle({ left: '16px', width: '200px', ...expected })
  rect.mockRestore()
})

test('Tab from the portaled search closes the list and continues from the trigger', () => {
  render(<Select label="Reason" searchable options={options} onChange={jest.fn()} />)
  const trigger = screen.getByRole('combobox', { name: 'Reason' })
  fireEvent.click(trigger)
  fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Tab' })
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(trigger).toHaveFocus()
})

test('choosing an option from the portaled list selects it', () => {
  const onChange = jest.fn()
  render(<Select label="Reason" options={options} onChange={onChange} />)
  fireEvent.click(screen.getByRole('combobox', { name: 'Reason' }))
  fireEvent.mouseDown(screen.getByRole('option', { name: 'Eva Water 50cl' }))
  fireEvent.click(screen.getByRole('option', { name: 'Eva Water 50cl' }))
  expect(onChange).toHaveBeenCalledWith('eva-50cl')
})

test('opening a searchable select from a focused trigger keeps the list open', () => {
  render(<Select label="Reason" searchable options={options} onChange={jest.fn()} />)
  const trigger = screen.getByRole('combobox', { name: 'Reason' })
  trigger.focus()
  fireEvent.click(trigger)
  expect(screen.getByRole('listbox')).toBeInTheDocument()
  expect(screen.getByRole('searchbox')).toHaveFocus()
})
