import { fireEvent, render, screen } from '@testing-library/react'

import FestiveDoodle, { festiveSeason } from './FestiveDoodle'

describe('festiveSeason', () => {
  it('is Christmas through 30 December and New Year from 31 December to 6 January', () => {
    expect(festiveSeason(new Date(2026, 11, 1))).toBe('christmas')
    expect(festiveSeason(new Date(2026, 11, 30))).toBe('christmas')
    expect(festiveSeason(new Date(2026, 11, 31))).toBe('new-year')
    expect(festiveSeason(new Date(2027, 0, 6))).toBe('new-year')
    expect(festiveSeason(new Date(2027, 0, 7))).toBeNull()
    expect(festiveSeason(new Date(2026, 10, 30))).toBeNull()
  })
})

describe('FestiveDoodle', () => {
  beforeEach(() => window.localStorage.clear())

  it('greets by season, naming the coming year on New Year’s Eve', () => {
    const { unmount } = render(<FestiveDoodle date={new Date(2026, 11, 24)} />)
    expect(screen.getByText('Merry Christmas')).toBeInTheDocument()
    unmount()
    render(<FestiveDoodle date={new Date(2026, 11, 31)} />)
    expect(screen.getByText('Happy New Year 2027')).toBeInTheDocument()
  })

  it('renders nothing when the flag is off or outside the season', () => {
    const { container, rerender } = render(<FestiveDoodle enabled={false} date={new Date(2026, 11, 24)} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<FestiveDoodle date={new Date(2027, 5, 1)} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('stays dismissed for the rest of that season', () => {
    const { container, unmount } = render(<FestiveDoodle date={new Date(2026, 11, 24)} />)
    fireEvent.click(screen.getByRole('button', { name: "Dismiss season's greetings" }))
    expect(container).toBeEmptyDOMElement()
    unmount()
    const again = render(<FestiveDoodle date={new Date(2026, 11, 25)} />)
    expect(again.container).toBeEmptyDOMElement()
    again.unmount()
    render(<FestiveDoodle date={new Date(2026, 11, 31)} />)
    expect(screen.getByText('Happy New Year 2027')).toBeInTheDocument()
  })

  it('keeps its particles out of the accessibility tree', () => {
    const { container } = render(<FestiveDoodle season="new-year" particles={5} date={new Date(2027, 0, 1)} />)
    const particles = container.querySelector('[aria-hidden="true"]')
    expect(particles?.children).toHaveLength(5)
  })

  it('spins each confetti piece inside its own falling wrapper', () => {
    const { container } = render(<FestiveDoodle season="new-year" particles={3} date={new Date(2027, 0, 1)} />)
    const wrappers = Array.from(container.querySelector('[aria-hidden="true"]')?.children ?? [])
    expect(wrappers.every((wrapper) => wrapper.children.length === 1)).toBe(true)
  })
})
