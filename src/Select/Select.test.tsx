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
