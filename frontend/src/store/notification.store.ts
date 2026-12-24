import { create } from 'zustand';

const MAX_NOTIFICATIONS = 50;
const DEDUP_WINDOW_MS = 2000;

export interface AppNotification {
  id: string;
  type: string;
  message: string;
  entityId?: string;
  entityType?: 'task' | 'project' | 'organization' | 'billing';
  actorId: string;
  createdAt: string;
  read: boolean;
  /** Kept on the server, so it is still here after a reload. */
  saved?: boolean;
}

interface NotificationState {
  notifications: AppNotification[];
  unreadCount: number;
  addNotification: (n: AppNotification) => void;
  /** Adds what the server has kept, without touching newer live ones. */
  mergeSaved: (saved: AppNotification[]) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clearNotifications: () => void;
}

const withCount = (notifications: AppNotification[]) => ({
  notifications,
  unreadCount: notifications.filter((n) => !n.read).length,
});

/** The team-wide "task updated" next to a personal "assigned to you" says the same thing twice. */
const isEchoOf = (live: AppNotification, saved: AppNotification) =>
  !live.saved &&
  !!live.entityId &&
  live.entityId === saved.entityId &&
  Math.abs(new Date(live.createdAt).getTime() - new Date(saved.createdAt).getTime()) < DEDUP_WINDOW_MS;

export const useNotificationStore = create<NotificationState>()((set, get) => ({
  notifications: [],
  unreadCount: 0,

  addNotification: (n) => {
    const { notifications } = get();

    // Dedup: same type + entityId within window
    const isDuplicate = notifications.some(
      (existing) =>
        existing.type === n.type &&
        existing.entityId === n.entityId &&
        Date.now() - new Date(existing.createdAt).getTime() < DEDUP_WINDOW_MS,
    );
    if (isDuplicate) return;
    if (notifications.some((existing) => existing.saved && isEchoOf(n, existing))) return;

    set(withCount([n, ...notifications].slice(0, MAX_NOTIFICATIONS)));
  },

  mergeSaved: (saved) => {
    const ids = new Set(saved.map((n) => n.id));
    const others = get().notifications.filter(
      (n) => !ids.has(n.id) && !saved.some((s) => isEchoOf(n, s)),
    );
    const merged = [...saved, ...others]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, MAX_NOTIFICATIONS);
    set(withCount(merged));
  },

  markRead: (id) => {
    const target = get().notifications.find((n) => n.id === id);
    if (!target || target.read) return;
    if (target.saved) {
      import('@/lib/api/notifications.api').then(({ notificationsApi }) => {
        notificationsApi.markAsRead(id).catch(() => {});
      });
    }
    set(withCount(get().notifications.map((n) => (n.id === id ? { ...n, read: true } : n))));
  },

  markAllRead: () => {
    // Fire-and-forget API call
    import('@/lib/api/notifications.api').then(({ notificationsApi }) => {
      notificationsApi.markAllAsRead().catch(() => {});
    });
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
      unreadCount: 0,
    }));
  },

  clearNotifications: () =>
    set({ notifications: [], unreadCount: 0 }),
}));
