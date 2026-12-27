import { useEffect, useMemo, useRef } from 'react'

import { EVENTS, ORIGIN, STATUS, useJoyride } from 'react-joyride'
import type { EventData, Step } from 'react-joyride'

import { findTourTarget } from './onboarding'
import OnboardingTooltip, { TurnOffToursContext } from './OnboardingTooltip'
import type { OnboardingOutcome, OnboardingStepDefinition } from './types'

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

export interface OnboardingTourProps {
  steps: OnboardingStepDefinition[]
  onStepChange: (index: number) => void
  onEnd: (outcome: OnboardingOutcome) => void
  /** Offers "Don't show tours on new pages" on every step; the tour then ends as skipped. */
  onTurnOffTours?: () => void
}

/** One run of a tour: a spotlight with a tooltip per step. Mounted per run, so each run starts at step one. */
const OnboardingTour = ({ steps, onStepChange, onEnd, onTurnOffTours }: OnboardingTourProps) => {
  const callbacks = useRef({ onStepChange, onEnd })
  useEffect(() => {
    callbacks.current = { onStepChange, onEnd }
  })
  const ended = useRef(false)
  const shownStep = useRef(false)
  const reducedMotion = useMemo(prefersReducedMotion, [])

  const tourSteps = useMemo<Step[]>(
    () =>
      steps.map((step) => ({
        id: step.target,
        // Resolved when the step opens, so re-rendered or responsive targets are found.
        target: () => findTourTarget(step.target),
        title: step.title,
        content: step.content,
        placement: step.placement ?? 'bottom',
      })),
    [steps]
  )

  const finish = (outcome: OnboardingOutcome) => {
    if (ended.current) return
    ended.current = true
    callbacks.current.onEnd(outcome)
  }

  const handleEvent = (data: EventData) => {
    if (data.type === EVENTS.TOOLTIP) {
      shownStep.current = true
      callbacks.current.onStepChange(data.index)
    }
    if (data.status === STATUS.SKIPPED) finish('skipped')
    // A tour whose targets all disappeared was never really seen.
    else if (data.status === STATUS.FINISHED) finish(shownStep.current ? 'completed' : 'interrupted')
  }

  const { controls, Tour } = useJoyride({
    steps: tourSteps,
    run: true,
    continuous: true,
    scrollToFirstStep: true,
    onEvent: handleEvent,
    tooltipComponent: OnboardingTooltip,
    locale: { back: 'Back', close: 'Close tour', last: 'Finish', next: 'Next', skip: 'Skip tour' },
    // Keep the tooltip clear of both screen edges on small screens.
    floatingOptions: { hideArrow: true, shiftOptions: { padding: 12 } },
    styles: { spotlight: { style: { stroke: 'var(--color-primary)', strokeWidth: 2 } } },
    options: {
      // The tour explains the page; it must not start the workflows it points at.
      blockTargetInteraction: true,
      closeButtonAction: 'skip',
      // Escape and arrow keys are handled below.
      dismissKeyAction: false,
      overlayClickAction: false,
      scrollDuration: reducedMotion ? 0 : 300,
      scrollOffset: 96,
      skipBeacon: true,
      spotlightPadding: 8,
      spotlightRadius: 12,
      targetWaitTimeout: 1500,
      // Above navigation layers, below SDK modals.
      zIndex: 3500,
    },
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const { index, size } = controls.info()
      if (event.key === 'Escape') controls.skip(ORIGIN.BUTTON_CLOSE)
      else if (event.key === 'ArrowRight' && index < size - 1) controls.next(ORIGIN.KEYBOARD)
      else if (event.key === 'ArrowLeft' && index > 0) controls.prev(ORIGIN.KEYBOARD)
      else return
      event.preventDefault()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [controls])

  // Hand focus back to where the user was once the tour closes.
  useEffect(() => {
    const previous = document.activeElement
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])

  // The tooltip renders in a portal inside Tour, so it reads the offer from context.
  return <TurnOffToursContext.Provider value={onTurnOffTours}>{Tour}</TurnOffToursContext.Provider>
}

export default OnboardingTour
