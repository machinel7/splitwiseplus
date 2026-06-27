import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;

    socket = io(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/ws`,
      {
        auth: { token },
        transports: ['websocket'],
        autoConnect: false,
      },
    );
  }
  return socket;
}

export function disconnectSocket() {
  if (socket?.connected) {
    socket.disconnect();
    socket = null;
  }
}
