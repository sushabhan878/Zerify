import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { io, type Socket } from 'socket.io-client';
import { WEB_URL, WS_URL } from '@/lib/config';
import { AuthService } from '@/services/auth.service';

export type ConnectionStatus = 'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'DISCONNECTED';
type Handler = (payload: any) => void;

/** Owns the app's single messaging socket. A fresh ticket is requested for every connection attempt. */
export function useMessagingSocket(enabled: boolean): { connectionStatus: ConnectionStatus; on: (event: string, handler: Handler) => () => void; emit: (event: string, payload?: unknown) => void } {
  const socketRef = useRef<Socket | null>(null);
  const handlers = useRef<[string, Handler][]>([]);
  const [status, setStatus] = useState<ConnectionStatus>('DISCONNECTED');

  useEffect(() => {
    if (!enabled) return;
    const socket = io(`${WS_URL}/messaging`, {
      auth: (done) => {
        AuthService.realtimeTicket().then(({ token }) => done({ token }), () => done({}));
      },
      // React Native sends the API's own address as the origin, which the API refuses. The website's is on its list.
      ...(Platform.OS === 'web' ? {} : { extraHeaders: { Origin: WEB_URL } }),
      transports: ['websocket', 'polling'],
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10_000,
    });
    socketRef.current = socket;
    for (const [event, handler] of handlers.current) socket.on(event, handler);
    socket.on('connect', () => setStatus('CONNECTED'));
    socket.on('connect_error', () => setStatus('RECONNECTING'));
    let reconnect: ReturnType<typeof setTimeout> | undefined;
    socket.on('disconnect', (reason) => {
      setStatus('RECONNECTING');
      // The server closes the socket periodically to re-authenticate it; the client library does not retry that case itself.
      if (reason === 'io server disconnect') reconnect = setTimeout(() => socket.connect(), 1000);
    });
    // Phones suspend sockets in the background, so reconnect as soon as the app is opened again.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !socket.connected) socket.connect();
    });
    return () => {
      clearTimeout(reconnect);
      appState.remove();
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
      setStatus('DISCONNECTED');
    };
  }, [enabled]);

  const on = useCallback((event: string, handler: Handler) => {
    handlers.current.push([event, handler]);
    socketRef.current?.on(event, handler);
    return () => {
      handlers.current = handlers.current.filter(([name, fn]) => name !== event || fn !== handler);
      socketRef.current?.off(event, handler);
    };
  }, []);
  const emit = useCallback((event: string, payload: unknown = {}) => { socketRef.current?.emit(event, payload); }, []);

  const waiting = enabled && status === 'DISCONNECTED';
  return { connectionStatus: waiting ? 'CONNECTING' : status, on, emit };
}
