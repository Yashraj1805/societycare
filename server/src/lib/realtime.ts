import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { getDb } from '../db/store';

let io: Server | null = null;

export function initRealtime(server: HttpServer) {
  io = new Server(server, {
    cors: { origin: config.clientOrigins, credentials: true },
  });

  // Sockets must present a valid JWT; each socket joins only its own user room.
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token as string | undefined;
      if (!token) return next(new Error('unauthorised'));
      const payload = jwt.verify(token, config.jwtSecret) as { sub: string };
      const user = getDb().users.find((u) => u.id === payload.sub && u.active);
      if (!user) return next(new Error('unauthorised'));
      socket.data.userId = user.id;
      next();
    } catch {
      next(new Error('unauthorised'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.userId}`);
  });
}

export function emitToUsers(userIds: string[], event: string, payload: unknown) {
  if (!io) return;
  for (const id of new Set(userIds)) io.to(`user:${id}`).emit(event, payload);
}
