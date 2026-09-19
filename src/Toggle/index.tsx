import { clsx } from 'clsx'

import styles from './Toggle.module.scss'

import Typography from '@/Typography'

type ToggleVariant = 'default' | 'success' | 'info' | 'warning' | 'danger'

type ToggleProps = {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  variant?: ToggleVariant
}

const Toggle = ({ label, checked, onChange, variant = 'default' }: ToggleProps) => (
  <label className={clsx(styles.toggleField, styles[variant])}>
    <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />

    <span className={styles.toggle} aria-hidden="true" />

    <Typography weight="medium">{label}</Typography>
  </label>
)

export default Toggle

export type { ToggleProps, ToggleVariant }
