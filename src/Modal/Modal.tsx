import { FC, ReactNode, useEffect } from 'react'

import { clsx } from 'clsx'

import styles from './Modal.module.scss'

import AppIcon from '@/AppIcon'
import useScrollLock from '@/hooks/use-scroll-lock'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  children: ReactNode
  position?: 'top' | 'center'
  showDefaultClose?: boolean
  className?: string
}

const Modal: FC<ModalProps> = ({
  isOpen,
  onClose,
  children,
  position = 'center',
  showDefaultClose = false,
  className,
}) => {
  useScrollLock(isOpen)
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }

    if (isOpen) {
      document.addEventListener('keydown', handleEscape)
    }

    return () => {
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div className={clsx(styles.modalOverlay, styles[position], { [styles.open]: isOpen })} onClick={onClose}>
      <div className={clsx(styles.modalContent, className)} onClick={(e) => e.stopPropagation()}>
        {children}
        {showDefaultClose && (
          <button type="button" className={styles.modalClose} onClick={onClose} aria-label="Close modal">
            <AppIcon name="close" size={24} />
          </button>
        )}
      </div>
    </div>
  )
}

Modal.displayName = "Modal"

export default Modal
export type { ModalProps }
