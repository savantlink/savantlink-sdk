import {
  addPendingProgress,
  findTourForPath,
  findTourTarget,
  getProgressUpdate,
  isOnTourPage,
  isPageBusy,
  matchesTourPath,
  mergeProgress,
  progressCacheKey,
  readCachedProgress,
  removeConfirmedProgress,
  resolveTourSteps,
  shouldAutoStart,
  writeCachedProgress,
} from './onboarding'
import type { OnboardingTourDefinition } from './types'

const tour = (overrides: Partial<OnboardingTourDefinition> = {}): OnboardingTourDefinition => ({
  id: 'sales-transactions',
  version: 2,
  title: 'Sales transactions',
  path: '/sales/transactions',
  steps: [
    { target: 'transactions-date-range', title: 'Dates', content: '…' },
    { target: 'transactions-export', title: 'Export', content: '…', anyOf: ['sales.transactions.export'] },
    { target: 'transactions-table', title: 'List', content: '…' },
  ],
  ...overrides,
})
const allow = () => true

test('a tour belongs to its page, and only when the user may open it', () => {
  const tours = [tour()]
  expect(findTourForPath('/sales/transactions/', tours, allow)).toBe(tours[0])
  expect(findTourForPath('/sales/transactions/TRX-1', tours, allow)).toBeUndefined()
  expect(findTourForPath('/sales/transactions', tours, () => false)).toBeUndefined()
})

test('patterns match detail pages but never the form routes beside them', () => {
  expect(matchesTourPath('/catalog/products/view/:slug', '/catalog/products/view/rice')).toBe(true)
  expect(matchesTourPath('/hrm/payroll/runs/:reference', '/hrm/payroll/runs/new')).toBe(false)
  expect(matchesTourPath('/:storeSlug/:registerSlug', '/ikeja/front-desk')).toBe(true)
  expect(matchesTourPath('/:storeSlug/:registerSlug', '/ikeja/front-desk/transactions')).toBe(false)
})

test('a section tour needs its section on screen and wins over a page tour', () => {
  const tours = [tour({ id: 'page', path: '/x/:id' }), tour({ id: 'tab', path: '/x/:id', section: 'tab' })]
  expect(findTourForPath('/x/1', tours, allow, ['tab'])?.id).toBe('tab')
  expect(findTourForPath('/x/1', tours, allow, [])?.id).toBe('page')
  expect(isOnTourPage(tours[1], '/x/1', ['other'])).toBe(false)
})

test('first visits start the tour; returning users do not, until the version changes', () => {
  expect(shouldAutoStart(tour(), undefined)).toBe(true)
  for (const status of ['completed', 'skipped', 'in_progress'] as const)
    expect(shouldAutoStart(tour(), { tourId: 'sales-transactions', version: 2, status })).toBe(false)
  expect(shouldAutoStart(tour(), { tourId: 'sales-transactions', version: 1, status: 'completed' })).toBe(true)
})

test('steps follow permissions and leave out missing targets', () => {
  const onPage = new Set(['transactions-date-range', 'transactions-export'])
  const steps = (permissions: string[]) =>
    resolveTourSteps(tour(), {
      hasAnyPermission: (...keys) => keys.some((key) => permissions.includes(key)),
      isTargetAvailable: (target) => onPage.has(target),
    }).map(({ target }) => target)
  expect(steps(['sales.transactions.export'])).toEqual(['transactions-date-range', 'transactions-export'])
  expect(steps([])).toEqual(['transactions-date-range'])
})

test('automatic tours save every outcome; replays only ever record a completion', () => {
  expect(getProgressUpdate(tour(), 'auto', 'started')).toEqual({ version: 2, status: 'in_progress', lastStep: 0 })
  expect(getProgressUpdate(tour(), 'auto', 'skipped', 1)).toEqual({ version: 2, status: 'skipped', lastStep: 1 })
  expect(getProgressUpdate(tour(), 'auto', 'interrupted', 1)).toEqual({
    version: 2,
    status: 'in_progress',
    lastStep: 1,
  })
  for (const outcome of ['started', 'skipped', 'interrupted'] as const)
    expect(getProgressUpdate(tour(), 'replay', outcome)).toBeNull()
  expect(getProgressUpdate(tour(), 'replay', 'completed', 2)).toEqual({ version: 2, status: 'completed', lastStep: 2 })
})

test('local progress only ever moves forward', () => {
  const merged = mergeProgress(
    [{ tourId: 'dashboard', version: 1, status: 'completed' }],
    [
      { tourId: 'dashboard', version: 1, status: 'skipped' },
      { tourId: 'users', version: 1, status: 'in_progress' },
    ]
  )
  expect(merged.get('dashboard')?.status).toBe('completed')
  expect(merged.get('users')?.status).toBe('in_progress')

  let pending = addPendingProgress([], { tourId: 'users', version: 1, status: 'completed' })
  pending = addPendingProgress(pending, { tourId: 'users', version: 1, status: 'in_progress' })
  expect(pending).toEqual([{ tourId: 'users', version: 1, status: 'completed' }])
  expect(removeConfirmedProgress(pending, { tourId: 'users', version: 1, status: 'completed' })).toEqual([])
})

test('the cache is scoped and tolerates corrupted or blocked storage', () => {
  expect(progressCacheKey('pending', 'b1:ada')).not.toBe(progressCacheKey('pending', 'b1:tunde'))
  const values = new Map<string, string>()
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value)
    },
    removeItem: (key: string) => {
      values.delete(key)
    },
  }
  const key = progressCacheKey('saved', 'b1:ada')
  writeCachedProgress(key, [{ tourId: 'users', version: 1, status: 'completed' }], storage)
  expect(readCachedProgress(key, storage)).toEqual([{ tourId: 'users', version: 1, status: 'completed' }])
  values.set(key, '{broken')
  expect(readCachedProgress(key, storage)).toEqual([])
  const blocked = {
    getItem: () => {
      throw new Error('SecurityError')
    },
    setItem: () => {
      throw new Error('QuotaExceededError')
    },
    removeItem: () => undefined,
  }
  expect(readCachedProgress(key, blocked)).toEqual([])
  expect(() => writeCachedProgress(key, [{ tourId: 'users', version: 1, status: 'completed' }], blocked)).not.toThrow()
})

test('targets resolve to the first visible element; hidden and off-canvas ones are skipped', () => {
  const element = (rect: Partial<DOMRect>, visibility = 'visible') =>
    ({ visibility, getBoundingClientRect: () => rect } as unknown as HTMLElement & { visibility: string })
  const view = {
    innerWidth: 1280,
    getComputedStyle: (item: Element) => ({ visibility: (item as unknown as { visibility: string }).visibility }),
  } as unknown as Window
  const offCanvas = element({ left: -280, right: 0, width: 280, height: 900 })
  const hidden = element({ left: 10, right: 200, width: 190, height: 40 }, 'hidden')
  const visible = element({ left: 10, right: 200, width: 190, height: 40 })
  const root = (elements: HTMLElement[]) => ({ querySelectorAll: () => elements } as unknown as Document)
  expect(findTourTarget('menu', root([offCanvas, hidden, visible]), view)).toBe(visible)
  expect(findTourTarget('menu', root([offCanvas]), view)).toBeNull()
})

test('tours wait for open modals, and automatic tours for typing unless focus is ignored', () => {
  document.body.className = ''
  const input = document.createElement('input')
  document.body.appendChild(input)
  input.focus()
  expect(isPageBusy(document)).toBe(true)
  expect(isPageBusy(document, { ignoreFocus: true })).toBe(false)
  document.body.classList.add('scrollLock')
  expect(isPageBusy(document, { ignoreFocus: true })).toBe(true)
  document.body.className = ''
  input.remove()
})
