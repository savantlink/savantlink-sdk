import { act, fireEvent, render, screen } from '@testing-library/react'

import Toast from './Toast'

describe('Toast', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('closes itself after its timeout', () => {
    const onClose = jest.fn()
    render(<Toast message="Saved" onClose={onClose} timeoutInterval={1000} />)
    act(() => jest.advanceTimersByTime(1000))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Saved')).not.toBeInTheDocument()
  })

  it('stays open without a timeout until it is dismissed', () => {
    const onClose = jest.fn()
    render(<Toast message="Discount removed" onClose={onClose} timeoutInterval={null} />)
    act(() => jest.advanceTimersByTime(60_000))
    expect(screen.getByRole('status')).toHaveTextContent('Discount removed')
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss message' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('runs its action', () => {
    const onUndo = jest.fn()
    render(<Toast message="Item removed" action={{ label: 'Undo', onClick: onUndo }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(onUndo).toHaveBeenCalledTimes(1)
  })

  it('announces danger toasts as alerts', () => {
    render(<Toast message="Failed" variant="danger" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Failed')
  })
})
