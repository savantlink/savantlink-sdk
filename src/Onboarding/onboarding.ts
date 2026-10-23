import type {
  OnboardingMode,
  OnboardingOutcome,
  OnboardingProgress,
  OnboardingProgressPayload,
  OnboardingStatus,
  OnboardingStepDefinition,
  OnboardingTourDefinition,
} from './types'

// Ordered by how far the user got, matching the API.
const STATUS_ORDER: OnboardingStatus[] = ['in_progress', 'skipped', 'completed']

const normalizeTourPath = (pathname: string) => (pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname)

const pathSegments = (pathname: string) => normalizeTourPath(pathname).split('/').filter(Boolean)

// Form routes share their parent's shape (`/returns/new` vs `/returns/:returnId`), so a `:param`
// never stands for one of them.
const ACTION_SEGMENTS = new Set(['new', 'create', 'add', 'bulk', 'edit'])

/** Whether a tour path such as `/catalog/products/view/:slug` matches the page, segment by segment. */
export const matchesTourPath = (tourPath: string, pathname: string) => {
  const expected = pathSegments(tourPath)
  const actual = pathSegments(pathname)
  return (
    expected.length === actual.length &&
    expected.every((segment, index) =>
      segment.startsWith(':') ? !ACTION_SEGMENTS.has(actual[index]) : segment === actual[index]
    )
  )
}

/** Whether the tour belongs to the page, and to the part of it on screen when it has a section. */
export const isOnTourPage = (tour: OnboardingTourDefinition, pathname: string, sections: readonly string[] = []) =>
  matchesTourPath(tour.path, pathname) && (!tour.section || sections.includes(tour.section))

// A section's tour is more specific than its page's; a literal path more than a pattern.
const specificity = ({ path, section }: OnboardingTourDefinition) =>
  (section ? 0 : 100) + pathSegments(path).filter((segment) => segment.startsWith(':')).length

/** The page's tour, when the user may open that page. */
export const findTourForPath = (
  pathname: string,
  tours: readonly OnboardingTourDefinition[],
  canOpen: (path: string) => boolean,
  sections: readonly string[] = []
) => {
  if (!canOpen(normalizeTourPath(pathname))) return undefined
  return tours
    .filter((tour) => isOnTourPage(tour, pathname, sections))
    .sort((first, second) => specificity(first) - specificity(second))[0]
}

/** A tour starts by itself only when the user has no record of its current version. */
export const shouldAutoStart = (tour: OnboardingTourDefinition, progress: OnboardingProgress | undefined) =>
  !progress || progress.version < tour.version

/** Steps the user may see whose target is on screen, in tour order. */
export const resolveTourSteps = (
  tour: OnboardingTourDefinition,
  {
    hasAnyPermission,
    isTargetAvailable,
  }: {
    hasAnyPermission: (...keys: string[]) => boolean
    isTargetAvailable: (target: string) => boolean
  }
): OnboardingStepDefinition[] =>
  tour.steps.filter(
    (step) => (!step.anyOf?.length || hasAnyPermission(...step.anyOf)) && isTargetAvailable(step.target)
  )

/**
 * What to save for a tour outcome, or null to leave saved progress alone. A replay only records a
 * completion, so replaying never resets or downgrades what was saved before.
 */
export const getProgressUpdate = (
  tour: OnboardingTourDefinition,
  mode: OnboardingMode,
  outcome: OnboardingOutcome,
  lastStep = 0
): OnboardingProgressPayload | null => {
  if (mode === 'replay')
    return outcome === 'completed' ? { version: tour.version, status: 'completed', lastStep } : null
  if (outcome === 'completed' || outcome === 'skipped') return { version: tour.version, status: outcome, lastStep }
  return { version: tour.version, status: 'in_progress', lastStep }
}

/** Whether `next` records more than `current`: a newer version, or a further status. */
export const isProgressAhead = (next: OnboardingProgress, current: OnboardingProgress | undefined) =>
  !current ||
  next.version > current.version ||
  (next.version === current.version && STATUS_ORDER.indexOf(next.status) > STATUS_ORDER.indexOf(current.status))

/** Saved progress combined with local saves the server has not confirmed yet. */
export const mergeProgress = (saved: readonly OnboardingProgress[], pending: readonly OnboardingProgress[]) => {
  const byTour = new Map(saved.map((progress) => [progress.tourId, progress]))
  pending.forEach((progress) => {
    if (isProgressAhead(progress, byTour.get(progress.tourId))) byTour.set(progress.tourId, progress)
  })
  return byTour
}

/** Adds a local save, unless the cache already holds something further for that tour. */
export const addPendingProgress = (pending: readonly OnboardingProgress[], progress: OnboardingProgress) => {
  const current = pending.find(({ tourId }) => tourId === progress.tourId)
  if (current && isProgressAhead(current, progress)) return [...pending]
  return [...pending.filter(({ tourId }) => tourId !== progress.tourId), progress]
}

/** Drops local saves the server now holds, or has gone beyond. */
export const removeConfirmedProgress = (pending: readonly OnboardingProgress[], saved: OnboardingProgress) =>
  pending.filter((progress) => progress.tourId !== saved.tourId || isProgressAhead(progress, saved))

/** Records a save the API confirmed, unless the list already holds something further (responses can arrive out of order). */
export const keepFurthestProgress = (saved: readonly OnboardingProgress[], progress: OnboardingProgress) => {
  const current = saved.find(({ tourId }) => tourId === progress.tourId)
  if (current && isProgressAhead(current, progress)) return [...saved]
  return [...saved.filter(({ tourId }) => tourId !== progress.tourId), progress]
}

/*
 * Local cache. `saved` is the last progress the API returned, so tours behave correctly offline;
 * `pending` holds saves the API has not accepted yet, retried when the connection returns. Both are
 * scoped to `<business>:<user>`, so progress never crosses tenants or users sharing a device.
 */

type ProgressStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const getStorage = (): ProgressStorage | undefined => {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

const isProgress = (value: unknown): value is OnboardingProgress => {
  const progress = value as OnboardingProgress | null
  return (
    typeof progress?.tourId === 'string' && Number.isInteger(progress.version) && STATUS_ORDER.includes(progress.status)
  )
}

export const progressCacheKey = (kind: 'saved' | 'pending', scope: string) => `hazel-onboarding-${kind}:${scope}`

export const readCachedProgress = (key: string, storage = getStorage()): OnboardingProgress[] => {
  try {
    const value: unknown = JSON.parse(storage?.getItem(key) ?? '[]')
    return Array.isArray(value) ? value.filter(isProgress) : []
  } catch {
    return []
  }
}

export const writeCachedProgress = (key: string, progress: readonly OnboardingProgress[], storage = getStorage()) => {
  try {
    if (progress.length) storage?.setItem(key, JSON.stringify(progress))
    else storage?.removeItem(key)
  } catch {
    // Storage can be full or blocked; the API remains the source of truth.
  }
}

/* Page checks */

const tourSelector = (target: string) => `[data-tour="${target.replace(/["\\]/g, '\\$&')}"]`

type View = Pick<Window, 'innerWidth' | 'getComputedStyle'>

/** Has a size and sits within the viewport horizontally, which excludes off-canvas menus. */
export const isElementVisible = (element: Element, view: View) => {
  const rect = element.getBoundingClientRect()
  if (!rect.width || !rect.height) return false
  if (rect.right <= 0 || rect.left >= view.innerWidth) return false
  return view.getComputedStyle(element).visibility !== 'hidden'
}

/** The first visible element for a target. Responsive layouts can render a target twice. */
export const findTourTarget = (
  target: string,
  root: Pick<Document, 'querySelectorAll'> = document,
  view: View = window
) =>
  Array.from(root.querySelectorAll<HTMLElement>(tourSelector(target))).find((element) =>
    isElementVisible(element, view)
  ) ?? null

/**
 * Whether starting a tour now would interrupt the user: a modal or drawer is open (SDK overlays
 * lock body scroll) or, unless `ignoreFocus`, the user is typing in a field.
 */
export const isPageBusy = (
  doc: Pick<Document, 'body' | 'activeElement' | 'querySelector'>,
  { ignoreFocus = false } = {}
) => {
  if (doc.body.classList.contains('scrollLock')) return true
  if (doc.querySelector('[aria-modal="true"]')) return true
  if (ignoreFocus) return false
  const active = doc.activeElement as HTMLElement | null
  return Boolean(active && (active.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName)))
}
