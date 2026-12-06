import type { Server } from 'socket.io';

declare global {
  var io: Server | undefined;
}

export const getIO = (): Server | null => {
  return globalThis.io || null;
};

export const notifyBoothUpdate = (boothData: any) => {
  const io = getIO();
  if (io) {
    console.log('Realtime broadcast -> booth:updated', boothData.id);
    io.emit('booth:updated', boothData);
  }
};

export const notifyBoothCreated = (boothData: any) => {
  const io = getIO();
  if (io) {
    console.log('Realtime broadcast -> booth:created', boothData.id);
    io.emit('booth:created', boothData);
  }
};

export const notifyBoothDeleted = (id: string) => {
  const io = getIO();
  if (io) {
    console.log('Realtime broadcast -> booth:deleted', id);
    io.emit('booth:deleted', id);
  }
};

export const notifyLayoutUpdated = (layoutData: any) => {
  const io = getIO();
  if (io) {
    console.log('Realtime broadcast -> layout:updated');
    io.emit('layout:updated', layoutData);
  }
};
