import { ReactNode, useCallback, useEffect, useState } from 'react'

import { clsx } from 'clsx'
import { X as CloseIcon } from 'lucide-react'

import styles from './Toast.module.scss'

import Typography from '@/Typography'

interface ToastAction {
  label: ReactNode
  onClick: () => void
}

interface ToastProps {
  message: ReactNode
  variant?: 'info' | 'success' | 'warning' | 'danger' | 'neutral'
  position?: 'top-left' | 'top-center' | 'top-right' | 'bottom-right' | 'bottom-left'
  onClose?: () => void
  icon?: ReactNode
  /** A single follow-up such as Undo, shown beside the message. */
  action?: ToastAction
  className?: string
  /** Milliseconds before the toast closes itself; null keeps it open until dismissed. */
  timeoutInterval?: number | null
}

const Toast = ({
  message,
  variant = 'info',
  position = 'top-right',
  onClose,
  icon,
  action,
  className,
  timeoutInterval = 5000,
}: ToastProps) => {
  const [isVisible, setIsVisible] = useState(true)

  const handleClose = useCallback(() => {
    setIsVisible(false)
    onClose?.()
  }, [onClose])

  useEffect(() => {
    if (timeoutInterval === null) return undefined
    const timer = setTimeout(handleClose, timeoutInterval)

    return () => clearTimeout(timer)
  }, [handleClose, timeoutInterval])

  if (!isVisible) return null

  return (
    <div
      role={variant === 'danger' ? 'alert' : 'status'}
      className={clsx(styles.toast, className, styles[`toast-${variant}`], styles[`toast-${position}`])}
    >
      <div className={styles['toast-content']}>
        {icon && <span className={styles.icon}>{icon}</span>}

        <Typography variant="regular">{message}</Typography>
      </div>

      {action && (
        <button type="button" className={styles['toast-action']} onClick={action.onClick}>
          {action.label}
        </button>
      )}
      <button type="button" className={styles['toast-close']} aria-label="Dismiss message" onClick={handleClose}>
        <CloseIcon size={18} aria-hidden="true" />
      </button>
    </div>
  )
}

Toast.displayName = 'Toast'

export default Toast
export type { ToastAction, ToastProps }
