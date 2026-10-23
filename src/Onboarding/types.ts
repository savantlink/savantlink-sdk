export type OnboardingStatus = 'in_progress' | 'skipped' | 'completed'

/** `auto` runs once on a first visit; `replay` is started by the user and never resets saved progress. */
export type OnboardingMode = 'auto' | 'replay'

/** How a tour run ended. `interrupted` covers leaving the page or the tour being stopped. */
export type OnboardingOutcome = 'started' | 'completed' | 'skipped' | 'interrupted'

export interface OnboardingProgress {
  tourId: string
  version: number
  status: OnboardingStatus
  lastStep?: number
  updatedAt?: string
}

export type OnboardingProgressPayload = Pick<OnboardingProgress, 'version' | 'status' | 'lastStep'>

export type OnboardingPlacement = 'top' | 'bottom' | 'left' | 'right' | 'auto' | 'center'

export interface OnboardingStepDefinition {
  /** The `data-tour` value of the element to highlight. */
  target: string
  title: string
  content: string
  placement?: OnboardingPlacement
  /** The step shows only when the user holds one of these permissions. */
  anyOf?: string[]
}

export interface OnboardingTourDefinition {
  /** Stable key saved with the user's progress: lowercase words separated by hyphens. */
  id: string
  /** Raise when the page changes enough that everyone should see the tour again. */
  version: number
  title: string
  /** The page the tour belongs to, e.g. `/catalog/products` or `/catalog/products/view/:slug`. */
  path: string
  /** A part of the page, such as a tab, declared with `useOnboardingSection(section)` while shown. */
  section?: string
  steps: OnboardingStepDefinition[]
}
