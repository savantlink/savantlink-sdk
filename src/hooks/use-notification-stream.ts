import { useSSE } from './use-sse'

export type Notification = {
  id: string
  type: string
  title: string
  message: string
  actionUrl: string
  createdAt: string
}

export type NotificationAuthClient = 'dashboard' | 'pos' | 'platform'

type UseNotificationStreamOptions = {
  authClient?: NotificationAuthClient
  baseAPIUrl: string
  onNotification: (notification: Notification) => void
  enabled?: boolean
}

const useNotificationStream = ({
  baseAPIUrl,
  authClient = 'dashboard',
  enabled = true,
  onNotification,
}: UseNotificationStreamOptions) => {
  return useSSE<Notification>({
    url: `${baseAPIUrl}/api/v1/notifications/stream?authClient=${encodeURIComponent(authClient)}`,

    event: 'notification',

    enabled,

    withCredentials: true,

    onMessage: onNotification,

    onOpen: () => {
      // console.log("Notification SSE request opened");
    },

    onConnected: () => {
      // console.log(
      //   "Notification stream confirmed by server",
      // );
    },

    onError: () => {
      // console.warn(
      //   "Notification stream disconnected or reconnecting",
      // );
    },
  })
}

export default useNotificationStream
