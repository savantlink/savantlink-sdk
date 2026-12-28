import { CSSProperties, RefObject, useLayoutEffect, useState } from 'react'

const EDGE = 8

interface AnchoredPositionOptions {
  gap?: number
  maxHeight?: number
  minWidth?: number
  align?: 'start' | 'end'
}

/**
 * Places a portaled, `position: fixed` panel against its anchor. It opens downward when the panel's content
 * fits (or there is more room below), otherwise upward, and follows the anchor on scroll and resize.
 */
const useAnchoredPosition = (
  open: boolean,
  anchor: RefObject<HTMLElement | null>,
  panel: RefObject<HTMLElement | null>,
  { gap = 4, maxHeight = 320, minWidth = 0, align = 'start' }: AnchoredPositionOptions = {}
) => {
  const [style, setStyle] = useState<CSSProperties>({})

  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const rect = anchor.current?.getBoundingClientRect()
      if (!rect) return
      const content = Math.min(maxHeight, panel.current?.scrollHeight || maxHeight)
      const below = window.innerHeight - rect.bottom - gap - EDGE
      const above = rect.top - gap - EDGE
      const down = below >= content || below >= above
      const width = Math.min(Math.max(rect.width, minWidth), window.innerWidth - EDGE * 2)
      const left = align === 'end' ? rect.right - width : rect.left
      setStyle({
        left: Math.max(EDGE, Math.min(left, window.innerWidth - width - EDGE)),
        width,
        maxHeight: Math.max(0, Math.min(maxHeight, down ? below : above)),
        ...(down ? { top: rect.bottom + gap } : { bottom: window.innerHeight - rect.top + gap }),
      })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, anchor, panel, gap, maxHeight, minWidth, align])

  return style
}

export default useAnchoredPosition
