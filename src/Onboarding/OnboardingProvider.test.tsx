import { useState } from 'react'

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'

import { progressCacheKey, readCachedProgress, writeCachedProgress } from './onboarding'
import { OnboardingProvider, useOnboarding, useOnboardingSection } from './OnboardingProvider'
import type { OnboardingProgress, OnboardingProgressPayload, OnboardingTourDefinition } from './types'

// The Joyride layer is replaced by buttons that end the run, so the tests drive outcomes directly.
jest.mock('./OnboardingTour', () => ({
  __esModule: true,
  default: ({
    steps,
    onEnd,
    onTurnOffTours,
  }: {
    steps: { target: string }[]
    onEnd: (outcome: string) => void
    onTurnOffTours?: () => void
  }) => (
    <div data-testid="tour" data-steps={steps.map(({ target }) => target).join(',')}>
      <button onClick={() => onEnd('completed')}>finish</button>
      <button onClick={() => onEnd('skipped')}>skip</button>
      {onTurnOffTours ? (
        <button
          onClick={() => {
            onTurnOffTours()
            onEnd('skipped')
          }}
        >
          turn off
        </button>
      ) : null}
    </div>
  ),
}))

const TOURS: OnboardingTourDefinition[] = [
  {
    id: 'pos-terminal',
    version: 1,
    title: 'POS terminal',
    path: '/:storeSlug/:registerSlug',
    section: 'pos-sales',
    steps: [
      { target: 'pos-search', title: 'Find products', content: '…' },
      { target: 'pos-menu', title: 'Your shift', content: '…', anyOf: ['sales.shifts.manage'] },
    ],
  },
]

// jsdom has no layout, so give tour targets a size.
beforeAll(() => {
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const size = this.hasAttribute('data-tour') ? 40 : 0
    return { left: 10, right: 10 + size, top: 10, bottom: 10 + size, width: size, height: size } as DOMRect
  })
})
beforeEach(() => {
  localStorage.clear()
  document.body.className = ''
})

const SalesScreen = ({ withSection = true }: { withSection?: boolean }) => {
  const Section = () => {
    useOnboardingSection('pos-sales')
    return null
  }
  return (
    <>
      {withSection ? <Section /> : null}
      <input data-tour="pos-search" />
      <button data-tour="pos-menu">menu</button>
    </>
  )
}

const Controls = () => {
  const { pageTour, replayTour, stopTour, isRunning, autoStart } = useOnboarding()
  return (
    <>
      <span data-testid="state">{`${pageTour?.id ?? 'none'}:${isRunning ? 'running' : 'idle'}`}</span>
      <span data-testid="auto-start">{String(autoStart)}</span>
      <button onClick={replayTour}>replay</button>
      <button onClick={stopTour}>stop</button>
    </>
  )
}

type Api = {
  loadProgress: jest.Mock<Promise<OnboardingProgress[]>, []>
  saveProgress: jest.Mock<Promise<OnboardingProgress>, [string, OnboardingProgressPayload]>
}
const api = (saved: OnboardingProgress[] = []): Api => ({
  loadProgress: jest.fn(async () => saved),
  saveProgress: jest.fn(async (tourId: string, payload: OnboardingProgressPayload) => ({ tourId, ...payload })),
})

const renderPos = ({
  scope = 'store-1:ada',
  client = api(),
  pathname = '/ikeja/front-desk',
  withSection = true,
  hasAnyPermission = () => true,
  autoStart,
  onAutoStartChange,
}: {
  scope?: string
  client?: Api
  pathname?: string
  withSection?: boolean
  hasAnyPermission?: (...keys: string[]) => boolean
  autoStart?: boolean
  onAutoStartChange?: (autoStart: boolean) => void
} = {}) => {
  const view = (props: { pathname: string; withSection: boolean; scope: string; autoStart?: boolean }) => (
    <OnboardingProvider
      scope={props.scope}
      tours={TOURS}
      pathname={props.pathname}
      loadProgress={client.loadProgress}
      saveProgress={client.saveProgress}
      hasAnyPermission={hasAnyPermission}
      ignoreFocusedFields
      autoStart={props.autoStart}
      onAutoStartChange={onAutoStartChange}
    >
      <SalesScreen withSection={props.withSection} />
      <Controls />
    </OnboardingProvider>
  )
  const result = render(view({ pathname, withSection, scope, autoStart }))
  return {
    ...result,
    client,
    rerenderWith: (next: Partial<{ pathname: string; withSection: boolean; scope: string; autoStart: boolean }>) =>
      result.rerender(view({ pathname, withSection, scope, autoStart, ...next })),
  }
}

const tour = () => screen.findByTestId('tour', {}, { timeout: 3000 })
const lastSave = (client: Api) => client.saveProgress.mock.calls[client.saveProgress.mock.calls.length - 1]

test('a first visit starts the tour once, records it, and saves the completion', async () => {
  const { client } = renderPos()
  expect((await tour()).dataset.steps).toBe('pos-search,pos-menu')
  expect(client.saveProgress).toHaveBeenCalledWith('pos-terminal', { version: 1, status: 'in_progress', lastStep: 0 })
  fireEvent.click(screen.getByText('finish'))
  await waitFor(() =>
    expect(lastSave(client)).toEqual(['pos-terminal', { version: 1, status: 'completed', lastStep: 0 }])
  )
  expect(screen.queryByTestId('tour')).toBeNull()
})

test('returning users are not interrupted, and a skipped replay keeps their completion', async () => {
  const client = api([{ tourId: 'pos-terminal', version: 1, status: 'completed' }])
  renderPos({ client })
  await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('pos-terminal:idle'))
  await new Promise((resolve) => setTimeout(resolve, 700))
  expect(screen.queryByTestId('tour')).toBeNull()

  fireEvent.click(screen.getByText('replay'))
  await tour()
  fireEvent.click(screen.getByText('skip'))
  expect(client.saveProgress).not.toHaveBeenCalled()
})

test('steps a user lacks permission for are left out', async () => {
  renderPos({ hasAnyPermission: () => false })
  expect((await tour()).dataset.steps).toBe('pos-search')
})

test('cashiers sharing a device keep separate progress', async () => {
  const shared = api()
  const first = renderPos({ client: shared, scope: 'store-1:ada' })
  await tour()
  fireEvent.click(screen.getByText('skip'))
  await waitFor(() => expect(lastSave(shared)?.[1].status).toBe('skipped'))
  first.unmount()

  // The device's next cashier has no progress of their own yet.
  renderPos({ client: api(), scope: 'store-1:tunde' })
  await tour()
  await waitFor(() =>
    expect(readCachedProgress(progressCacheKey('saved', 'store-1:tunde'))[0]?.status).toBe('in_progress')
  )
  expect(readCachedProgress(progressCacheKey('saved', 'store-1:ada'))[0]?.status).toBe('skipped')
})

test('offline: the tour runs, progress is kept locally and synced when the connection returns', async () => {
  const client = api()
  client.loadProgress.mockRejectedValue(new Error('Network Error'))
  client.saveProgress.mockRejectedValue(new Error('Network Error'))
  renderPos({ client })
  await tour()
  fireEvent.click(screen.getByText('finish'))
  await waitFor(() =>
    expect(readCachedProgress(progressCacheKey('pending', 'store-1:ada'))).toEqual([
      { tourId: 'pos-terminal', version: 1, status: 'completed', lastStep: 0 },
    ])
  )

  client.loadProgress.mockResolvedValue([])
  client.saveProgress.mockImplementation(async (tourId, payload) => ({ tourId, ...payload }))
  await act(async () => {
    window.dispatchEvent(new Event('online'))
  })
  await waitFor(() =>
    expect(lastSave(client)).toEqual(['pos-terminal', { version: 1, status: 'completed', lastStep: 0 }])
  )
  await waitFor(() => expect(readCachedProgress(progressCacheKey('pending', 'store-1:ada'))).toEqual([]))
})

test('offline with a known completion, the tour does not start again', async () => {
  writeCachedProgress(progressCacheKey('saved', 'store-1:ada'), [
    { tourId: 'pos-terminal', version: 1, status: 'completed' },
  ])
  const client = api()
  client.loadProgress.mockRejectedValue(new Error('Network Error'))
  renderPos({ client })
  await new Promise((resolve) => setTimeout(resolve, 900))
  expect(screen.queryByTestId('tour')).toBeNull()
})

test('nothing starts while a modal is open, outside its section, or without targets', async () => {
  document.body.classList.add('scrollLock')
  const { rerenderWith } = renderPos({ withSection: false })
  await new Promise((resolve) => setTimeout(resolve, 700))
  expect(screen.getByTestId('state').textContent).toBe('none:idle')
  rerenderWith({ withSection: true })
  await new Promise((resolve) => setTimeout(resolve, 700))
  expect(screen.queryByTestId('tour')).toBeNull()
  document.body.classList.remove('scrollLock')
  await tour()
})

test('leaving the section or stopping the tour ends it as interrupted', async () => {
  const { client, rerenderWith } = renderPos()
  await tour()
  rerenderWith({ withSection: false })
  await waitFor(() => expect(screen.queryByTestId('tour')).toBeNull())
  expect(lastSave(client)).toEqual(['pos-terminal', { version: 1, status: 'in_progress', lastStep: 0 }])

  rerenderWith({ withSection: true })
  fireEvent.click(screen.getByText('replay'))
  await tour()
  fireEvent.click(screen.getByText('stop'))
  await waitFor(() => expect(screen.queryByTestId('tour')).toBeNull())
})

test('without a scope no tour runs and no progress loads', async () => {
  const client = api()
  const Wrapper = () => {
    const [scope] = useState<string | undefined>(undefined)
    return (
      <OnboardingProvider
        scope={scope}
        tours={TOURS}
        pathname="/ikeja/front-desk"
        loadProgress={client.loadProgress}
        saveProgress={client.saveProgress}
      >
        <SalesScreen />
        <Controls />
      </OnboardingProvider>
    )
  }
  render(<Wrapper />)
  await new Promise((resolve) => setTimeout(resolve, 300))
  expect(client.loadProgress).not.toHaveBeenCalled()
  expect(screen.getByTestId('state').textContent).toBe('none:idle')
})

test('with automatic tours off, a first visit starts nothing but a replay still runs', async () => {
  const { client } = renderPos({ autoStart: false })
  await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('pos-terminal:idle'))
  expect(screen.getByTestId('auto-start').textContent).toBe('false')
  await new Promise((resolve) => setTimeout(resolve, 900))
  expect(screen.queryByTestId('tour')).toBeNull()
  expect(client.saveProgress).not.toHaveBeenCalled()

  fireEvent.click(screen.getByText('replay'))
  await tour()
  // A tour the user asked for has no "turn off" offer.
  expect(screen.queryByText('turn off')).toBeNull()
})

test('turning tours off from a tour that started by itself saves the choice and skips the tour', async () => {
  const onAutoStartChange = jest.fn()
  const { client, rerenderWith } = renderPos({ onAutoStartChange })
  await tour()
  fireEvent.click(screen.getByText('turn off'))
  expect(onAutoStartChange).toHaveBeenCalledWith(false)
  await waitFor(() =>
    expect(lastSave(client)).toEqual(['pos-terminal', { version: 1, status: 'skipped', lastStep: 0 }])
  )
  expect(screen.queryByTestId('tour')).toBeNull()
  rerenderWith({ autoStart: false })
  expect(screen.getByTestId('auto-start').textContent).toBe('false')
})

test('tours offer no "turn off" when the app cannot save the choice', async () => {
  renderPos()
  await tour()
  expect(screen.queryByText('turn off')).toBeNull()
})

test('turning automatic tours back on starts the tour of a page not yet seen', async () => {
  const { rerenderWith } = renderPos({ autoStart: false })
  await new Promise((resolve) => setTimeout(resolve, 700))
  expect(screen.queryByTestId('tour')).toBeNull()
  rerenderWith({ autoStart: true })
  await tour()
})
