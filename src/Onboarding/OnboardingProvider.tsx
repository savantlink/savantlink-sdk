import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import {
  addPendingProgress,
  findTourForPath,
  findTourTarget,
  getProgressUpdate,
  isOnTourPage,
  isPageBusy,
  isProgressAhead,
  keepFurthestProgress,
  mergeProgress,
  progressCacheKey,
  readCachedProgress,
  removeConfirmedProgress,
  resolveTourSteps,
  shouldAutoStart,
  writeCachedProgress,
} from './onboarding'
import OnboardingTour from './OnboardingTour'
import type {
  OnboardingMode,
  OnboardingOutcome,
  OnboardingProgress,
  OnboardingProgressPayload,
  OnboardingStepDefinition,
  OnboardingTourDefinition,
} from './types'

export interface OnboardingContextValue {
  /** The tour for the page being viewed, when the user can take it. */
  pageTour?: OnboardingTourDefinition
  /** Whether tours start by themselves on pages the user has not seen. */
  autoStart: boolean
  isRunning: boolean
  /** Plays the page's tour again, whatever was saved before. */
  replayTour: () => void
  /** Ends the running tour without completing it, e.g. when the screen locks. */
  stopTour: () => void
  /** Marks a part of the page with its own tour as shown; returns the cleanup. */
  registerSection: (section: string) => () => void
}

export interface OnboardingProviderProps {
  children: ReactNode
  /**
   * `<business>:<user>`. Progress and its local cache are kept per scope, so users sharing a device
   * stay independent. Without a scope no tours run.
   */
  scope?: string
  tours: readonly OnboardingTourDefinition[]
  /** The current route path from the app's router. */
  pathname: string
  loadProgress: () => Promise<OnboardingProgress[]>
  saveProgress: (tourId: string, payload: OnboardingProgressPayload) => Promise<OnboardingProgress>
  /** Whether the user may open a page (plan, role). Defaults to every page. */
  canOpen?: (pathname: string) => boolean
  /** Whether the user holds any of the permissions a step lists. Defaults to true. */
  hasAnyPermission?: (...keys: string[]) => boolean
  /** True while data the tour points at is still loading. */
  isPageLoading?: () => boolean
  /** Ignore a focused field when deciding whether an automatic tour would interrupt (always-focused search boxes). */
  ignoreFocusedFields?: boolean
  /**
   * Whether tours start by themselves on a first visit. When false, tours run only through
   * `replayTour`. Pass false until the user's choice has loaded. Defaults to true.
   */
  autoStart?: boolean
  /**
   * Saves the user's choice. When given, tours that started by themselves offer
   * "Don't show tours on new pages", which calls this with false and skips the tour.
   */
  onAutoStartChange?: (autoStart: boolean) => void
}

type ActiveTour = {
  key: number
  tour: OnboardingTourDefinition
  mode: OnboardingMode
  steps: OnboardingStepDefinition[]
}

const READY_POLL_MS = 250
const READY_TIMEOUT_MS: Record<OnboardingMode, number> = { auto: 10000, replay: 4000 }
const allowAll = () => true
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const OnboardingContext = createContext<OnboardingContextValue>({
  autoStart: true,
  isRunning: false,
  replayTour: () => undefined,
  stopTour: () => undefined,
  registerSection: () => () => undefined,
})

export const useOnboarding = () => useContext(OnboardingContext)

/** Declares that a part of the page with its own tour, such as a tab, is on screen. */
export const useOnboardingSection = (section: string) => {
  const { registerSection } = useOnboarding()
  useEffect(() => registerSection(section), [registerSection, section])
}

/**
 * Runs first-visit tours and replays for the app's pages. The API is the source of truth for
 * progress; a local cache per scope keeps tours correct offline and retries unsent saves when the
 * connection returns. Saves only ever move progress forward, matching the API.
 */
export const OnboardingProvider = ({
  children,
  scope,
  tours,
  pathname,
  loadProgress,
  saveProgress,
  canOpen = allowAll,
  hasAnyPermission = allowAll,
  isPageLoading,
  ignoreFocusedFields = false,
  autoStart = true,
  onAutoStartChange,
}: OnboardingProviderProps) => {
  const api = useRef({ loadProgress, saveProgress, isPageLoading, onAutoStartChange })
  useEffect(() => {
    api.current = { loadProgress, saveProgress, isPageLoading, onAutoStartChange }
  })
  const [saved, setSaved] = useState<{ scope: string; progress: OnboardingProgress[] }>()
  const [active, setActive] = useState<ActiveTour | null>(null)
  const [sections, setSections] = useState<string[]>([])
  const activeRef = useRef<ActiveTour | null>(null)
  const runCount = useRef(0)
  const lastStep = useRef(0)
  const autoLaunched = useRef(new Set<string>())
  const replayRequest = useRef<AbortController | null>(null)

  const registerSection = useCallback((section: string) => {
    setSections((current) => [...current, section])
    return () =>
      setSections((current) => {
        const index = current.indexOf(section)
        return index < 0 ? current : [...current.slice(0, index), ...current.slice(index + 1)]
      })
  }, [])

  const pageTour = useMemo(
    () => (scope ? findTourForPath(pathname, tours, canOpen, sections) : undefined),
    [scope, pathname, tours, canOpen, sections]
  )

  // Also runs after unmount (e.g. the cashier signed out), so the cache is written directly.
  const recordSaved = useCallback((owner: string, progress: OnboardingProgress) => {
    const pendingKey = progressCacheKey('pending', owner)
    const savedKey = progressCacheKey('saved', owner)
    writeCachedProgress(pendingKey, removeConfirmedProgress(readCachedProgress(pendingKey), progress))
    writeCachedProgress(savedKey, keepFurthestProgress(readCachedProgress(savedKey), progress))
    setSaved((current) =>
      current?.scope === owner ? { scope: owner, progress: keepFurthestProgress(current.progress, progress) } : current
    )
  }, [])

  const send = useCallback(
    (owner: string, tourId: string, payload: OnboardingProgressPayload) =>
      api.current
        .saveProgress(tourId, payload)
        .then((progress) => recordSaved(owner, { ...progress, tourId }))
        .catch(() => undefined),
    [recordSaved]
  )

  // Load progress per scope; offline, fall back to the last copy. Unsent saves go out once the API answers.
  useEffect(() => {
    if (!scope) return
    let cancelled = false
    const load = () =>
      api.current
        .loadProgress()
        .then((progress) => {
          if (cancelled) return
          writeCachedProgress(progressCacheKey('saved', scope), progress)
          setSaved({ scope, progress })
          const byTour = new Map(progress.map((item) => [item.tourId, item]))
          const pending = readCachedProgress(progressCacheKey('pending', scope)).filter((item) =>
            isProgressAhead(item, byTour.get(item.tourId))
          )
          writeCachedProgress(progressCacheKey('pending', scope), pending)
          pending.forEach(({ tourId, version, status, lastStep: step }) =>
            send(scope, tourId, { version, status, lastStep: step })
          )
        })
        .catch(() => {
          if (!cancelled) setSaved({ scope, progress: readCachedProgress(progressCacheKey('saved', scope)) })
        })
    load()
    window.addEventListener('online', load)
    return () => {
      cancelled = true
      window.removeEventListener('online', load)
    }
  }, [scope, send])

  const progress = useMemo(
    () =>
      saved && saved.scope === scope
        ? mergeProgress(saved.progress, readCachedProgress(progressCacheKey('pending', saved.scope)))
        : undefined,
    [saved, scope]
  )

  const persist = useCallback(
    (tour: OnboardingTourDefinition, mode: OnboardingMode, outcome: OnboardingOutcome, step = 0) => {
      const payload = getProgressUpdate(tour, mode, outcome, step)
      if (!payload || !scope) return
      const key = progressCacheKey('pending', scope)
      // Kept locally until the API confirms it, so a failed save neither loses progress nor relaunches the tour.
      writeCachedProgress(key, addPendingProgress(readCachedProgress(key), { tourId: tour.id, ...payload }))
      send(scope, tour.id, payload)
    },
    [scope, send]
  )

  /** Resolves the steps once the page has loaded and nothing would be interrupted, or null on timeout. */
  const waitForTour = useCallback(
    async (tour: OnboardingTourDefinition, mode: OnboardingMode, signal: AbortSignal) => {
      const deadline = Date.now() + READY_TIMEOUT_MS[mode]
      let previousCount = -1
      while (!signal.aborted && Date.now() < deadline) {
        const ignoreFocus = mode === 'replay' || ignoreFocusedFields
        if (!api.current.isPageLoading?.() && !isPageBusy(document, { ignoreFocus })) {
          const steps = resolveTourSteps(tour, {
            hasAnyPermission,
            isTargetAvailable: (target) => Boolean(findTourTarget(target)),
          })
          // Two matching checks in a row: conditional sections have finished rendering.
          if (steps.length && steps.length === previousCount) return steps
          previousCount = steps.length
        } else previousCount = -1
        await wait(READY_POLL_MS)
      }
      return null
    },
    [hasAnyPermission, ignoreFocusedFields]
  )

  const begin = useCallback(
    (tour: OnboardingTourDefinition, mode: OnboardingMode, steps: OnboardingStepDefinition[]) => {
      if (activeRef.current) return
      if (mode === 'auto') autoLaunched.current.add(tour.id)
      runCount.current += 1
      lastStep.current = 0
      const session = { key: runCount.current, tour, mode, steps }
      activeRef.current = session
      setActive(session)
      persist(tour, mode, 'started')
    },
    [persist]
  )

  const end = useCallback(
    (session: ActiveTour, outcome: OnboardingOutcome) => {
      if (activeRef.current?.key !== session.key) return
      activeRef.current = null
      setActive(null)
      persist(session.tour, session.mode, outcome, lastStep.current)
    },
    [persist]
  )

  // First visit: start once the page has settled. Never more than once per tour in a session.
  useEffect(() => {
    if (!autoStart || !pageTour || !progress || active) return
    if (autoLaunched.current.has(pageTour.id)) return
    if (!shouldAutoStart(pageTour, progress.get(pageTour.id))) return
    const controller = new AbortController()
    waitForTour(pageTour, 'auto', controller.signal).then((steps) => {
      if (steps && !controller.signal.aborted) begin(pageTour, 'auto', steps)
    })
    return () => controller.abort()
  }, [autoStart, pageTour, progress, active, waitForTour, begin])

  // Leaving the page (or its section) ends its tour and cancels a replay still waiting to start.
  useEffect(() => {
    const session = activeRef.current
    if (session && !isOnTourPage(session.tour, pathname, sections)) end(session, 'interrupted')
  }, [pathname, sections, end])
  useEffect(() => () => replayRequest.current?.abort(), [pathname])

  const replayTour = useCallback(() => {
    if (!pageTour || activeRef.current) return
    replayRequest.current?.abort()
    const controller = new AbortController()
    replayRequest.current = controller
    waitForTour(pageTour, 'replay', controller.signal).then((steps) => {
      if (steps && !controller.signal.aborted) begin(pageTour, 'replay', steps)
    })
  }, [pageTour, waitForTour, begin])

  const stopTour = useCallback(() => {
    replayRequest.current?.abort()
    if (activeRef.current) end(activeRef.current, 'interrupted')
  }, [end])

  const value = useMemo(
    () => ({ pageTour, autoStart, isRunning: Boolean(active), replayTour, stopTour, registerSection }),
    [pageTour, autoStart, active, replayTour, stopTour, registerSection]
  )

  return (
    <OnboardingContext.Provider value={value}>
      {children}
      {active ? (
        <OnboardingTour
          key={active.key}
          steps={active.steps}
          onStepChange={(index) => {
            // Saved against the tour definition, which does not depend on what this user can see.
            lastStep.current = Math.max(active.tour.steps.indexOf(active.steps[index]), 0)
          }}
          onEnd={(outcome) => end(active, outcome)}
          // Only a tour that started by itself offers to stop them; a replay was asked for.
          onTurnOffTours={
            active.mode === 'auto' && onAutoStartChange ? () => api.current.onAutoStartChange?.(false) : undefined
          }
        />
      ) : null}
    </OnboardingContext.Provider>
  )
}

export default OnboardingProvider
