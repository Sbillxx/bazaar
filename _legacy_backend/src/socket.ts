import { Server as HTTPServer } from 'http';
import { Server, Socket } from 'socket.io';

let io: Server | null = null;

export const initSocket = (server: HTTPServer) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:3000',
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      credentials: true
    }
  });

  io.on('connection', (socket: Socket) => {
    console.log(`Realtime socket client connected: ${socket.id}`);

    socket.on('disconnect', () => {
      console.log(`Realtime socket client disconnected: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = (): Server => {
  if (!io) {
    throw new Error('Socket.io has not been initialized!');
  }
  return io;
};

export const notifyBoothUpdate = (boothData: any) => {
  if (io) {
    console.log('Realtime broadcast -> booth:updated', boothData.id);
    io.emit('booth:updated', boothData);
  }
};

export const notifyBoothCreated = (boothData: any) => {
  if (io) {
    console.log('Realtime broadcast -> booth:created', boothData.id);
    io.emit('booth:created', boothData);
  }
};

export const notifyBoothDeleted = (id: string) => {
  if (io) {
    console.log('Realtime broadcast -> booth:deleted', id);
    io.emit('booth:deleted', id);
  }
};

export const notifyLayoutUpdated = (layoutData: any) => {
  if (io) {
    console.log('Realtime broadcast -> layout:updated');
    io.emit('layout:updated', layoutData);
  }
};
