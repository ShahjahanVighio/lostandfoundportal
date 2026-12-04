import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

interface SocketContextType {
  socket: Socket | null;
  connected: boolean;
  onlineUserIds: number[];
  isUserOnline: (userId?: number) => boolean;
  pushPermission: NotificationPermission;
  requestPushPermission: () => Promise<NotificationPermission>;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token } = useAuth();
  const { showToast } = useToast();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<number[]>([]);
  const [pushPermission, setPushPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'denied',
  );
  const swRegistrationRef = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        swRegistrationRef.current = reg;
      })
      .catch(() => {
        // Ignore service worker registration errors in unsupported environments
      });
  }, []);

  const showBrowserNotification = async (title: string, body: string, url = '/') => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const options: NotificationOptions = {
      body,
      icon: '/favicon.png',
      badge: '/favicon.png',
      data: { url },
    };

    try {
      const reg = swRegistrationRef.current || (await navigator.serviceWorker?.ready);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return;
      }
    } catch {
      // Fallback to Notification constructor below
    }

    try {
      const n = new Notification(title, options);
      n.onclick = () => {
        window.focus();
        if (url && window.location.pathname !== url) {
          window.location.href = url;
        }
        n.close();
      };
    } catch {
      // Ignore if browser blocks Notification constructor
    }
  };

  const requestPushPermission = async (): Promise<NotificationPermission> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Browser notifications are not supported in this browser.', 'warning');
      return 'denied';
    }
    const result = await Notification.requestPermission();
    setPushPermission(result);
    if (result === 'granted') {
      showToast('Push notifications enabled!', 'success');
    } else if (result === 'denied') {
      showToast('Push notifications were blocked by the browser.', 'warning');
    }
    return result;
  };

  useEffect(() => {
    if (!user || !token) {
      setSocket((prev) => {
        prev?.disconnect();
        return null;
      });
      setConnected(false);
      return;
    }

    const s = io('http://localhost:3000', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => {
      setConnected(false);
      setOnlineUserIds([]);
    });
    s.on('presence:update', (payload: { onlineUserIds?: number[] }) => {
      if (Array.isArray(payload?.onlineUserIds)) {
        setOnlineUserIds(payload.onlineUserIds);
      }
    });

    s.on('notification:new', (notif: { message?: string; link?: string }) => {
      if (!notif?.message) return;
      showToast(notif.message, 'info');
      void showBrowserNotification('SpotMyStuff', notif.message, notif.link || '/');
    });

    s.on(
      'chat:event',
      (payload: {
        eventType: string;
        conversationId: number;
        message?: {
          senderId?: number;
          text?: string | null;
          content?: string | null;
          attachmentName?: string | null;
          attachmentType?: string | null;
          sender?: { name?: string };
        };
      }) => {
        if (payload?.eventType !== 'message' || !payload.message) return;
        if (payload.message.senderId === user.id) return;

        const senderName = payload.message.sender?.name || 'Someone';
        const preview =
          (payload.message.text || payload.message.content)?.trim() ||
          (payload.message.attachmentType === 'audio'
            ? 'Sent a voice note'
            : payload.message.attachmentName
              ? `Sent ${payload.message.attachmentName}`
              : 'Sent an attachment');

        if (!window.location.pathname.startsWith('/messages')) {
          showToast(`${senderName}: ${preview}`, 'info');
        }
        void showBrowserNotification(
          `Message from ${senderName}`,
          preview,
          `/messages?conversationId=${payload.conversationId}`,
        );
      },
    );

    setSocket(s);

    return () => {
      s.disconnect();
      setConnected(false);
    };
  }, [user?.id, token]);

  const isUserOnline = (userId?: number) => Boolean(userId && onlineUserIds.includes(userId));

  return (
    <SocketContext.Provider
      value={{ socket, connected, onlineUserIds, isUserOnline, pushPermission, requestPushPermission }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within a SocketProvider');
  return ctx;
};
