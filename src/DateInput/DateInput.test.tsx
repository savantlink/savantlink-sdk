import { fireEvent, render, screen } from '@testing-library/react'

import DateInput from '.'

const opened: string[] = []

beforeEach(() => {
  opened.length = 0
  Object.defineProperty(HTMLInputElement.prototype, 'showPicker', {
    configurable: true,
    value(this: HTMLInputElement) {
      opened.push(this.getAttribute('aria-label') ?? '')
    },
  })
})

const renderRange = (startDate: string, endDate: string, onRangeChange = jest.fn()) => {
  render(
    <DateInput
      mode="range"
      placeholder="Select date range"
      startDate={startDate}
      endDate={endDate}
      onRangeChange={onRangeChange}
    />
  )
  return onRangeChange
}

test('a complete range reopens at its start date, so earlier dates can be chosen', () => {
  const onRangeChange = renderRange('2026-10-23', '2026-10-23')
  fireEvent.click(screen.getByRole('button'))
  expect(opened).toEqual(['Start date'])

  const start = screen.getByLabelText('Start date') as HTMLInputElement
  expect(start.min).toBe('')
  fireEvent.change(start, { target: { value: '2026-09-01' } })
  // An earlier start keeps the existing end date.
  expect(onRangeChange).toHaveBeenCalledWith({ startDate: '2026-09-01', endDate: '2026-10-23' })
})

test('a range waiting for its end date continues with the end picker', () => {
  renderRange('2026-10-01', '')
  fireEvent.click(screen.getByRole('button'))
  expect(opened).toEqual(['End date'])
  expect((screen.getByLabelText('End date') as HTMLInputElement).min).toBe('2026-10-01')
})

test('an empty range starts with the start picker', () => {
  renderRange('', '')
  fireEvent.click(screen.getByRole('button'))
  expect(opened).toEqual(['Start date'])
})
