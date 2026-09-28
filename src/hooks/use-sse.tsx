'use client'

import { useEffect, useRef, useState } from 'react'

type SSEStatus = 'idle' | 'connecting' | 'connected' | 'error'

type UseSSEOptions<T> = {
  url: string
  event?: string
  enabled?: boolean
  withCredentials?: boolean

  onMessage: (data: T) => void

  onOpen?: () => void
  onConnected?: () => void
  onError?: (event: Event) => void
}

export const useSSE = <T,>({
  url,
  event = 'message',
  enabled = true,
  withCredentials = true,
  onMessage,
  onOpen,
  onConnected,
  onError,
}: UseSSEOptions<T>) => {
  const [status, setStatus] = useState<SSEStatus>('idle')

  const onMessageRef = useRef(onMessage)
  const onOpenRef = useRef(onOpen)
  const onConnectedRef = useRef(onConnected)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    onMessageRef.current = onMessage
  }, [onMessage])

  useEffect(() => {
    onOpenRef.current = onOpen
  }, [onOpen])

  useEffect(() => {
    onConnectedRef.current = onConnected
  }, [onConnected])

  useEffect(() => {
    onErrorRef.current = onError
  }, [onError])

  useEffect(() => {
    if (!enabled || !url) {
      setStatus('idle')

      return
    }

    setStatus('connecting')

    const eventSource = new EventSource(url, {
      withCredentials,
    })

    const handleOpen = () => {
      // console.log("SSE HTTP connection opened");

      onOpenRef.current?.()
    }

    const handleConnected = () => {
      // console.log("Server confirmed SSE connection");

      setStatus('connected')

      onConnectedRef.current?.()
    }

    const parseMessage = (messageEvent: MessageEvent<string>) => {
      try {
        const data = JSON.parse(messageEvent.data) as T

        onMessageRef.current(data)
      } catch (error) {
        // console.error("Invalid SSE payload:", error);
      }
    }

    const handleMessage = (messageEvent: MessageEvent<string>) => {
      parseMessage(messageEvent)
    }

    /**
     * Custom SSE events are typed by addEventListener as Event,
     * so convert it to MessageEvent here instead of casting to
     * the global EventListener type.
     */
    const handleCustomMessage = (customEvent: Event) => {
      parseMessage(customEvent as MessageEvent<string>)
    }

    const handleError = (errorEvent: Event) => {
      /**
       * EventSource reconnects automatically when the connection
       * is temporarily interrupted.
       */
      if (eventSource.readyState === EventSource.CONNECTING) {
        setStatus('connecting')
      } else {
        setStatus('error')
      }

      onErrorRef.current?.(errorEvent)
    }

    eventSource.addEventListener('open', handleOpen)

    eventSource.addEventListener('connected', handleConnected)

    if (event === 'message') {
      eventSource.addEventListener('message', handleMessage)
    } else {
      eventSource.addEventListener(event, handleCustomMessage)
    }

    eventSource.addEventListener('error', handleError)

    return () => {
      eventSource.removeEventListener('open', handleOpen)

      eventSource.removeEventListener('connected', handleConnected)

      if (event === 'message') {
        eventSource.removeEventListener('message', handleMessage)
      } else {
        eventSource.removeEventListener(event, handleCustomMessage)
      }

      eventSource.removeEventListener('error', handleError)

      eventSource.close()

      setStatus('idle')
    }
  }, [url, event, enabled, withCredentials])

  return {
    status,
    isConnected: status === 'connected',
  }
}
