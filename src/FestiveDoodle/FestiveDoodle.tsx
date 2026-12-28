import { CSSProperties, useEffect, useState } from 'react'

import { clsx } from 'clsx'
import { X } from 'lucide-react'

import styles from './FestiveDoodle.module.scss'

import Button from '@/Button'
import Typography from '@/Typography'

type FestiveSeason = 'christmas' | 'new-year'

interface FestiveDoodleProps {
  /** The app's feature flag: nothing renders when false. */
  enabled?: boolean
  /** "auto" follows the calendar: Christmas from 1 to 30 December, New Year from 31 December to 6 January. */
  season?: FestiveSeason | 'auto'
  /** The day "auto" checks; today by default. */
  date?: Date
  /** How many snowflakes or confetti pieces fall; fewer suit busy screens such as a POS terminal. */
  particles?: number
  position?: 'bottom-left' | 'bottom-right'
  title?: string
  message?: string
  /** Dismissals are remembered per season and year under this local storage key. */
  storageKey?: string
  className?: string
}

/** The celebration for a day, or null outside the festive window. */
const festiveSeason = (date: Date): FestiveSeason | null => {
  const month = date.getMonth()
  const day = date.getDate()
  if (month === 11) return day === 31 ? 'new-year' : 'christmas'
  if (month === 0 && day <= 6) return 'new-year'
  return null
}

/** The year being celebrated: New Year's Eve looks ahead to the coming year. */
const celebratedYear = (date: Date, season: FestiveSeason) =>
  season === 'new-year' && date.getMonth() === 11 ? date.getFullYear() + 1 : date.getFullYear()

const DEFAULT_COPY: Record<FestiveSeason, { title: (year: number) => string; message: string }> = {
  christmas: { title: () => 'Merry Christmas', message: 'Wishing you a joyful season.' },
  'new-year': { title: (year) => `Happy New Year ${year}`, message: "Here's to a prosperous year ahead." },
}

// A fixed pseudo-random spread, so particles look scattered without differing between renders.
const spread = (index: number, salt: number) => {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453
  return value - Math.floor(value)
}

const particleStyle = (index: number) =>
  ({
    '--festive-left': `${spread(index, 1) * 100}%`,
    '--festive-delay': `${-spread(index, 2) * 14}s`,
    '--festive-duration': `${9 + spread(index, 3) * 8}s`,
    '--festive-size': `${4 + spread(index, 4) * 5}px`,
    '--festive-drift': `${(spread(index, 5) - 0.5) * 80}px`,
  } as CSSProperties)

// Storage can be unavailable (private windows, blocked site data); the doodle then simply shows again.
const isDismissed = (key: string) => {
  try {
    return window.localStorage.getItem(key) === 'dismissed'
  } catch {
    return false
  }
}
const rememberDismissal = (key: string) => {
  try {
    window.localStorage.setItem(key, 'dismissed')
  } catch {
    // Dismissal still applies for this visit.
  }
}

const ChristmasTree = () => (
  <svg className={styles.doodle} viewBox="0 0 64 64" aria-hidden="true">
    <path className={styles.star} d="M32 3l2.6 5.4 5.9.8-4.3 4.1 1 5.8L32 16.3l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" />
    <path className={styles.treeTop} d="M32 14L18 32h28z" />
    <path className={styles.treeMiddle} d="M32 24L14 44h36z" />
    <path className={styles.treeBottom} d="M32 34L10 56h44z" />
    <rect className={styles.trunk} x="28" y="56" width="8" height="6" rx="1" />
    {[
      [28, 29],
      [37, 31],
      [24, 40],
      [33, 42],
      [41, 39],
      [20, 51],
      [30, 52],
      [40, 50],
      [46, 53],
    ].map(([cx, cy], index) => (
      <circle key={`${cx}-${cy}`} className={styles.light} cx={cx} cy={cy} r="2" style={{ animationDelay: `${index * 0.3}s` }} />
    ))}
  </svg>
)

const Fireworks = () => (
  <svg className={styles.doodle} viewBox="0 0 64 64" aria-hidden="true">
    {[
      [20, 22, 0],
      [44, 18, 0.6],
      [34, 42, 1.2],
    ].map(([cx, cy, delay]) => (
      <g key={`${cx}-${cy}`} className={styles.burst} style={{ transformOrigin: `${cx}px ${cy}px`, animationDelay: `${delay}s` }}>
        {Array.from({ length: 8 }, (_, ray) => {
          const angle = (ray * Math.PI) / 4
          return (
            <line
              key={ray}
              x1={cx + Math.cos(angle) * 4}
              y1={cy + Math.sin(angle) * 4}
              x2={cx + Math.cos(angle) * 11}
              y2={cy + Math.sin(angle) * 11}
            />
          )
        })}
      </g>
    ))}
  </svg>
)

/**
 * A light seasonal doodle: falling snow at Christmas, confetti at New Year, and a small dismissible greeting.
 * It never blocks the page (the particles ignore pointer events) and stays still for reduced-motion users.
 */
const FestiveDoodle = ({
  enabled = true,
  season = 'auto',
  date,
  particles = 28,
  position = 'bottom-left',
  title,
  message,
  storageKey = 'festive-doodle',
  className,
}: FestiveDoodleProps) => {
  const [active, setActive] = useState<{ season: FestiveSeason; year: number; key: string } | null>(null)
  const time = date?.getTime()

  // The date and dismissals are only known in the browser, so the doodle appears after mount and server markup stays empty.
  useEffect(() => {
    const today = time === undefined ? new Date() : new Date(time)
    const current = season === 'auto' ? festiveSeason(today) : season
    if (!enabled || !current) {
      setActive(null)
      return
    }
    const year = celebratedYear(today, current)
    const key = `${storageKey}:${current}-${year}`
    setActive(isDismissed(key) ? null : { season: current, year, key })
  }, [enabled, season, time, storageKey])

  if (!active) return null

  const copy = DEFAULT_COPY[active.season]
  const christmas = active.season === 'christmas'
  const dismiss = () => {
    rememberDismissal(active.key)
    setActive(null)
  }

  return (
    <div className={clsx(styles.festive, className)} data-season={active.season}>
      <div className={styles.particles} aria-hidden="true">
        {Array.from({ length: particles }, (_, index) => (
          <span key={index} className={christmas ? styles.snow : styles.confetti} style={particleStyle(index)}>
            {!christmas && <span className={styles.piece} />}
          </span>
        ))}
      </div>
      <aside
        className={clsx(styles.card, position === 'bottom-right' ? styles.bottomRight : styles.bottomLeft)}
        aria-label="Season's greetings"
      >
        {christmas ? <ChristmasTree /> : <Fireworks />}
        <div className={styles.copy}>
          <Typography weight="bold">{title ?? copy.title(active.year)}</Typography>
          <Typography variant="small">{message ?? copy.message}</Typography>
        </div>
        <Button
          skin="flat"
          size="sm"
          className={styles.close}
          icon={<X size={16} aria-hidden="true" />}
          aria-label="Dismiss season's greetings"
          onClick={dismiss}
        />
      </aside>
    </div>
  )
}

export default FestiveDoodle
export { festiveSeason }
export type { FestiveDoodleProps, FestiveSeason }
