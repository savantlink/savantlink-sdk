import { fireEvent, render, screen } from '@testing-library/react'

import Select from '.'

const options = [
  { label: 'Aquafina Table Water 75cl', value: 'aquafina-75cl' },
  { label: 'Eva Water 50cl', value: 'eva-50cl' },
]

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
