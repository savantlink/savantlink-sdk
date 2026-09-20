import { ReactNode, useCallback, useEffect, useState } from 'react'

import { clsx } from 'clsx'
import { X as CloseIcon } from 'lucide-react'

import styles from './Toast.module.scss'

import Typography from '@/Typography'

interface ToastProps {
  message: ReactNode
  variant?: 'info' | 'success' | 'warning' | 'danger'
  position?: 'top-left' | 'top-right' | 'bottom-right' | 'bottom-left'
  onClose?: () => void
  icon?: ReactNode
  className?: string
  timeoutInterval?: number
}

const Toast = ({
  message,
  variant = 'info',
  position = 'top-right',
  onClose,
  icon,
  className,
  timeoutInterval = 5000,
}: ToastProps) => {
  const [isVisible, setIsVisible] = useState(true)

  const handleClose = useCallback(() => {
    setIsVisible(false)
    onClose?.()
  }, [onClose])

  useEffect(() => {
    const timer = setTimeout(handleClose, timeoutInterval)

    return () => clearTimeout(timer)
  }, [handleClose, timeoutInterval])

  if (!isVisible) return null

  return (
    <div className={clsx(styles.toast, className, styles[`toast-${variant}`], styles[`toast-${position}`])}>
      <div className={styles['toast-content']}>
        {icon && <span className={styles.icon}>{icon}</span>}

        <Typography variant="regular">{message}</Typography>
      </div>

      <CloseIcon className={styles['toast-close']} onClick={handleClose} />
    </div>
  )
}

Toast.displayName = 'Toast'

export default Toast
export type { ToastProps }
