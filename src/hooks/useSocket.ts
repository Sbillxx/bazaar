import { useEffect } from 'react';
import { io, Socket } from 'socket.io-client';
import { useBoothStore } from '../store/boothStore';

let socketInstance: Socket | null = null;

function isServerlessHost(): boolean {
  if (typeof window === 'undefined') return false;
  if (process.env.NEXT_PUBLIC_DISABLE_SOCKET === 'true') return true;
  return window.location.hostname.endsWith('.vercel.app');
}

export const getSocket = (): Socket | null => {
  if (isServerlessHost()) return null;
  if (!socketInstance) {
    socketInstance = io({
      transports: ['websocket', 'polling'],
      autoConnect: true,
      withCredentials: false,
    });
  }
  return socketInstance;
};

export const useSocket = () => {
  const {
    onBoothUpdated,
    onBoothCreated,
    onBoothDeleted,
    onLayoutUpdated,
    fetchBooths,
    fetchLayout,
  } = useBoothStore();

  useEffect(() => {
    // On Vercel serverless, use lightweight 15s polling instead of Socket.IO
    if (isServerlessHost()) {
      const timer = setInterval(() => {
        fetchBooths();
        fetchLayout();
      }, 15000);
      return () => clearInterval(timer);
    }

    const socket = getSocket();
    if (!socket) return;

    const handleConnect = () => {
      console.log('Realtime socket client connected to server!');
    };

    const handleDisconnect = () => {
      console.log('Realtime socket client disconnected!');
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('booth:updated', onBoothUpdated);
    socket.on('booth:created', onBoothCreated);
    socket.on('booth:deleted', onBoothDeleted);
    socket.on('layout:updated', onLayoutUpdated);

    if (!socket.connected) {
      socket.connect();
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('booth:updated', onBoothUpdated);
      socket.off('booth:created', onBoothCreated);
      socket.off('booth:deleted', onBoothDeleted);
      socket.off('layout:updated', onLayoutUpdated);
    };
  }, [
    onBoothUpdated,
    onBoothCreated,
    onBoothDeleted,
    onLayoutUpdated,
    fetchBooths,
    fetchLayout,
  ]);

  return getSocket();
};
