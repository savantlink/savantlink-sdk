import { fireEvent, render, screen } from '@testing-library/react'
import type { TooltipRenderProps } from 'react-joyride'

import OnboardingTooltip, { TurnOffToursContext } from './OnboardingTooltip'

const button = (action: string) => ({
  'aria-label': action,
  'data-action': action,
  onClick: jest.fn(),
  role: 'button',
  title: action,
})

const props = (): TooltipRenderProps =>
  ({
    backProps: button('back'),
    closeProps: button('close'),
    primaryProps: button('primary'),
    skipProps: button('skip'),
    tooltipProps: { 'aria-modal': true, role: 'alertdialog' },
    continuous: true,
    index: 0,
    isLastStep: false,
    size: 3,
    step: { target: 'pos-search', title: 'Find products', content: 'Search the catalogue.' },
  }) as unknown as TooltipRenderProps

test('a tour that started by itself offers to stop tours on new pages, then skips', () => {
  const turnOff = jest.fn()
  const tooltip = props()
  render(
    <TurnOffToursContext.Provider value={turnOff}>
      <OnboardingTooltip {...tooltip} />
    </TurnOffToursContext.Provider>
  )
  fireEvent.click(screen.getByText("Don't show tours on new pages"))
  expect(turnOff).toHaveBeenCalledTimes(1)
  expect(tooltip.skipProps.onClick).toHaveBeenCalledTimes(1)
})

test('without the offer, the tooltip shows only the tour controls', () => {
  render(<OnboardingTooltip {...props()} />)
  expect(screen.queryByText("Don't show tours on new pages")).toBeNull()
  expect(screen.getByText('Skip tour')).toBeTruthy()
})
