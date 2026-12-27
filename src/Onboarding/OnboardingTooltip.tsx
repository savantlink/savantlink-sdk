import { createContext, useContext, useId } from 'react'
import type { MouseEvent } from 'react'

import type { TooltipRenderProps } from 'react-joyride'

import styles from './OnboardingTooltip.module.scss'

import AppIcon from '@/AppIcon'
import Button from '@/Button'
import Typography from '@/Typography'

/** Set while a tour that started by itself can offer to stop tours on pages the user has not seen. */
export const TurnOffToursContext = createContext<(() => void) | undefined>(undefined)

// Joyride's button props carry their own labels; the visible text here replaces them.
const withoutChildren = <T extends object>(props: T) => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { children, ...rest } = props as T & { children?: unknown }
  return rest
}

const OnboardingTooltip = ({
  backProps,
  closeProps,
  index,
  isLastStep,
  primaryProps,
  size,
  skipProps,
  step,
  tooltipProps,
}: TooltipRenderProps) => {
  const id = useId()
  const turnOffTours = useContext(TurnOffToursContext)
  const progress = `Step ${index + 1} of ${size}`

  return (
    <div
      {...tooltipProps}
      className={styles.tooltip}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-content`}
    >
      <div className={styles.header}>
        <Typography variant="small" weight="medium" className={styles.progress}>
          {progress}
        </Typography>
        <Button
          {...withoutChildren(closeProps)}
          type="button"
          skin="flat"
          size="sm"
          className={styles.close}
          icon={<AppIcon name="close" size={18} />}
        />
      </div>
      <div
        className={styles.progressTrack}
        role="progressbar"
        aria-label={progress}
        aria-valuemin={1}
        aria-valuemax={size}
        aria-valuenow={index + 1}
      >
        <span className={styles.progressFill} style={{ width: `${((index + 1) / size) * 100}%` }} />
      </div>
      <Typography tag="h2" variant="h6" weight="bold" id={`${id}-title`} className={styles.title}>
        {step.title}
      </Typography>
      <Typography id={`${id}-content`} className={styles.content}>
        {step.content}
      </Typography>
      <div className={styles.footer}>
        {isLastStep ? null : (
          <Button {...withoutChildren(skipProps)} type="button" skin="flat" size="sm">
            Skip tour
          </Button>
        )}
        <div className={styles.navigation}>
          {index > 0 ? (
            <Button {...withoutChildren(backProps)} type="button" skin="outline" size="sm">
              Back
            </Button>
          ) : null}
          <Button {...withoutChildren(primaryProps)} type="button" size="sm">
            {isLastStep ? 'Finish' : 'Next'}
          </Button>
        </div>
      </div>
      {turnOffTours ? (
        <Button
          type="button"
          skin="flat"
          size="sm"
          className={styles.turnOff}
          onClick={(event: MouseEvent<HTMLElement>) => {
            turnOffTours()
            skipProps.onClick(event)
          }}
        >
          Don&apos;t show tours on new pages
        </Button>
      ) : null}
    </div>
  )
}

export default OnboardingTooltip
