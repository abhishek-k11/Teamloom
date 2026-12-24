'use client';

import { useEffect } from 'react';
import { notificationsApi, type Notification } from '@/lib/api/notifications.api';
import { getSocket } from '@/lib/socket';
import { useAuthStore } from '@/store/auth.store';
import { useNotificationStore, type AppNotification } from '@/store/notification.store';

type SavedNotification = Omit<Notification, 'userId' | 'organizationId' | 'actor'>;

function toAppNotification(n: SavedNotification): AppNotification {
  return {
    id: n.id,
    type: n.type,
    message: n.message ?? n.title,
    entityId: n.entityId ?? undefined,
    entityType: (n.entityType as AppNotification['entityType']) ?? undefined,
    actorId: n.actorId ?? '',
    createdAt: n.createdAt,
    read: n.read,
    saved: true,
  };
}

/** Personal notifications: loads the ones the server kept, then follows new ones live. */
export function useSavedNotifications() {
  const userId = useAuthStore((s) => s.user?.id);
  const status = useAuthStore((s) => s.status);
  // A renewed login can create a new socket, so the listener must follow the token.
  const accessToken = useAuthStore((s) => s.accessToken);

  useEffect(() => {
    if (status !== 'authenticated' || !userId) return;
    let active = true;

    function load() {
      notificationsApi.list({ limit: 30 }).then(
        (res) => {
          if (active) {
            useNotificationStore.getState().mergeSaved((res.data.data ?? []).map(toAppNotification));
          }
        },
        // The bell stays usable with live notifications only
        () => {},
      );
    }

    load();
    return () => {
      active = false;
    };
  }, [status, userId]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    function handleNotification(event: { data: SavedNotification }) {
      useNotificationStore.getState().mergeSaved([toAppNotification(event.data)]);
    }

    socket.on('notification', handleNotification);
    return () => {
      socket.off('notification', handleNotification);
    };
  }, [status, accessToken]);
}
