import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

// import { useNotificationStream } from "@/hooks/useNotificationStream";
// import {
//   useGetNotifications,
//   useReadAllNotification,
//   useReadNotification,
// } from "@/hooks/apis/notifications";

import type { Notification, NotificationAuthClient } from '@/hooks/use-notification-stream'
import useNotificationStream from '@/hooks/use-notification-stream'
import useSound from '@/hooks/use-sound'

export type NotificationContextValue = {
  notifications: Notification[]
  unreadCount: number
  isConnected: boolean
  readNotification: (id: string) => void
  readAllNotifications: () => void
}

export type NotificationProviderProps = {
  children: ReactNode
  baseAPIUrl: string
  authClient?: NotificationAuthClient
  streamEvents?: Record<string, (data: unknown) => void>
  notificationsData: Notification[]
  markNotificationAsRead: (id: string) => void
  markAllNotificationsAsRead: () => void
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined)

export const NotificationProvider = ({
  children,
  notificationsData,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  baseAPIUrl,
  authClient = 'dashboard',
  streamEvents,
}: NotificationProviderProps) => {
  /**
   * Notifications received during the current SSE session.
   */
  const [realtimeNotifications, setRealtimeNotifications] = useState<Notification[]>([])

  /**
   * Allows us to optimistically hide notifications immediately
   * without waiting for the notifications query to refetch.
   */
  const [readNotificationIds, setReadNotificationIds] = useState<Set<string>>(new Set())

  const { playNotificationSound } = useSound()
  const handleNotification = useCallback(
    (notification: Notification) => {
      setRealtimeNotifications((current) => {
        /**
         * Protect against the same SSE notification being
         * received more than once.
         */
        if (current.some((item) => item.id === notification.id)) {
          return current
        }

        return [notification, ...current]
      })

      playNotificationSound()
    },
    [playNotificationSound]
  )

  const { isConnected } = useNotificationStream({
    baseAPIUrl,
    authClient,
    onNotification: handleNotification,
    additionalEvents: streamEvents,
  })

  /**
   * Merge:
   *
   * 1. Newly received SSE notifications
   * 2. Persisted notifications returned by the API
   *
   * Map prevents duplicates when an SSE notification later
   * appears in a query/refetch response.
   */
  const notifications = useMemo(() => {
    const persistedNotifications = notificationsData ?? []

    const notificationMap = new Map<string, Notification>()

    for (const notification of [...realtimeNotifications, ...persistedNotifications]) {
      if (readNotificationIds.has(notification.id)) {
        continue
      }

      notificationMap.set(notification.id, notification)
    }

    return Array.from(notificationMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
  }, [realtimeNotifications, notificationsData, readNotificationIds])

  const unreadCount = notifications.length

  const readNotification = useCallback(
    (id: string) => {
      /**
       * Optimistically remove it from the UI.
       */
      setReadNotificationIds((current) => {
        const updated = new Set(current)

        updated.add(id)

        return updated
      })

      markNotificationAsRead(id)
    },
    [markNotificationAsRead]
  )

  const readAllNotifications = useCallback(() => {
    const notificationIds = notifications.map((notification) => notification.id)

    /**
     * Optimistically mark everything currently visible
     * as read.
     */
    setReadNotificationIds((current) => {
      const updated = new Set(current)

      notificationIds.forEach((id) => updated.add(id))

      return updated
    })

    markAllNotificationsAsRead()
  }, [notifications, markAllNotificationsAsRead])

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        isConnected,
        readNotification,
        readAllNotifications,
      }}
    >
      {children}
    </NotificationContext.Provider>
  )
}

export const useNotifications = () => {
  const context = useContext(NotificationContext)

  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider')
  }

  return context
}
