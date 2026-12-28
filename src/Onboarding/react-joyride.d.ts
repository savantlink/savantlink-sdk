/**
 * The parts of react-joyride 3 the SDK uses. The package ships its types as `.d.cts`/`.d.mts`, which
 * the SDK's TypeScript (4.4) cannot read; remove this file once the SDK moves to TypeScript 4.7+.
 * Apps on a current TypeScript resolve the package's own types.
 */
declare module 'react-joyride' {
  import type { CSSProperties, ElementType, MouseEventHandler, ReactElement, ReactNode, SVGAttributes } from 'react'

  type ValueOf<T> = T[keyof T]

  export const EVENTS: {
    readonly TOUR_START: 'tour:start'
    readonly STEP_BEFORE: 'step:before'
    readonly TOOLTIP: 'tooltip'
    readonly STEP_AFTER: 'step:after'
    readonly TOUR_END: 'tour:end'
    readonly TOUR_STATUS: 'tour:status'
    readonly TARGET_NOT_FOUND: 'error:target_not_found'
    readonly ERROR: 'error'
  }
  export const STATUS: {
    readonly IDLE: 'idle'
    readonly READY: 'ready'
    readonly WAITING: 'waiting'
    readonly RUNNING: 'running'
    readonly PAUSED: 'paused'
    readonly SKIPPED: 'skipped'
    readonly FINISHED: 'finished'
  }
  export const ORIGIN: {
    readonly BUTTON_BACK: 'button_back'
    readonly BUTTON_CLOSE: 'button_close'
    readonly BUTTON_PRIMARY: 'button_primary'
    readonly BUTTON_SKIP: 'button_skip'
    readonly KEYBOARD: 'keyboard'
    readonly OVERLAY: 'overlay'
  }

  export type Origin = ValueOf<typeof ORIGIN>
  export type Status = ValueOf<typeof STATUS>
  export type Placement = 'top' | 'bottom' | 'left' | 'right' | 'auto' | 'center'

  export interface Step {
    id?: string
    target: string | HTMLElement | (() => HTMLElement | null)
    title?: ReactNode
    content: ReactNode
    placement?: Placement
  }

  export interface Controls {
    info: () => { index: number; size: number; status: Status }
    next: (origin?: Origin | null) => void
    prev: (origin?: Origin | null) => void
    skip: (origin?: 'button_close' | 'button_skip' | null) => void
  }

  export interface EventData {
    type: ValueOf<typeof EVENTS> | string
    status: Status
    index: number
    size: number
  }

  type ButtonProps = {
    'aria-label': string
    'data-action': string
    onClick: MouseEventHandler<HTMLElement>
    role: string
    title: string
  }

  export interface TooltipRenderProps {
    backProps: ButtonProps
    closeProps: ButtonProps
    primaryProps: ButtonProps
    skipProps: ButtonProps
    tooltipProps: { 'aria-modal': boolean; role: string }
    controls: Controls
    continuous: boolean
    index: number
    isLastStep: boolean
    size: number
    step: Step
  }

  export interface Props {
    steps: Step[]
    run?: boolean
    continuous?: boolean
    scrollToFirstStep?: boolean
    onEvent?: (data: EventData, controls: Controls) => void
    tooltipComponent?: ElementType<TooltipRenderProps>
    locale?: Partial<Record<'back' | 'close' | 'last' | 'next' | 'skip', ReactNode>>
    floatingOptions?: { hideArrow?: boolean; shiftOptions?: { padding?: number } }
    styles?: {
      spotlight?: SVGAttributes<SVGPathElement>
      [element: string]: CSSProperties | SVGAttributes<SVGPathElement> | undefined
    }
    options?: {
      blockTargetInteraction?: boolean
      closeButtonAction?: 'close' | 'skip' | 'replay'
      dismissKeyAction?: 'close' | 'next' | 'replay' | false
      overlayClickAction?: 'close' | 'next' | 'replay' | false
      scrollDuration?: number
      scrollOffset?: number
      skipBeacon?: boolean
      spotlightPadding?: number
      spotlightRadius?: number
      targetWaitTimeout?: number
      zIndex?: number
    }
  }

  export function useJoyride(props: Props): { controls: Controls; Tour: ReactElement | null }
}
