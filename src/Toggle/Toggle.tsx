import { clsx } from 'clsx'

import styles from './Toggle.module.scss'

import Typography from '@/Typography'

type ToggleVariant = 'default' | 'success' | 'info' | 'warning' | 'danger'

type ToggleProps = {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
  variant?: ToggleVariant
  disabled?: boolean
}

const Toggle = ({ label, checked, onChange, variant = 'default', description, disabled = false }: ToggleProps) => (
  <label className={clsx(styles.toggleField, styles[variant], disabled && styles.disabled)}>
    <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} disabled={disabled} />

    <span className={styles.toggle} aria-hidden="true" />
    <div className={styles.textGroup}>
      <Typography weight="medium">{label}</Typography>
      {description && <Typography className={styles.description}>{description}</Typography>}
    </div>
  </label>
)

export default Toggle

export type { ToggleProps, ToggleVariant }
