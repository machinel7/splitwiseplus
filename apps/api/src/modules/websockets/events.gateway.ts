import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { Logger } from '@nestjs/common';

export enum SocketEvent {
  JOIN_GROUP = 'join_group',
  LEAVE_GROUP = 'leave_group',
  EXPENSE_CREATED = 'expense_created',
  EXPENSE_UPDATED = 'expense_updated',
  EXPENSE_DELETED = 'expense_deleted',
  SETTLEMENT_CREATED = 'settlement_created',
  MEMBER_JOINED = 'member_joined',
  ONLINE_USERS = 'online_users',
}

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
  namespace: '/ws',
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private logger = new Logger('EventsGateway');

  // Mapeia socketId → { userId, groupIds[] }
  private connectedUsers = new Map<string, { userId: string; groupIds: Set<string> }>();

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth.token ||
        client.handshake.headers.authorization?.split(' ')[1];

      if (!token) {
        client.disconnect();
        return;
      }

      const payload = new JwtService().verify(token, {
        secret: process.env.JWT_SECRET || 'supersecretkey',
      });

      this.connectedUsers.set(client.id, {
        userId: payload.sub,
        groupIds: new Set(),
      });

      this.logger.log(`Client connected: ${client.id} (user: ${payload.sub})`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const user = this.connectedUsers.get(client.id);
    if (user) {
      // Notifica os grupos que o usuário saiu
      for (const groupId of user.groupIds) {
        this.broadcastOnlineUsers(groupId);
      }
      this.connectedUsers.delete(client.id);
    }
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage(SocketEvent.JOIN_GROUP)
  handleJoinGroup(
    @MessageBody() data: { groupId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const user = this.connectedUsers.get(client.id);
    if (!user) return;

    client.join(`group:${data.groupId}`);
    user.groupIds.add(data.groupId);
    this.broadcastOnlineUsers(data.groupId);
    this.logger.log(`User ${user.userId} joined group room: ${data.groupId}`);
  }

  @SubscribeMessage(SocketEvent.LEAVE_GROUP)
  handleLeaveGroup(
    @MessageBody() data: { groupId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const user = this.connectedUsers.get(client.id);
    if (!user) return;

    client.leave(`group:${data.groupId}`);
    user.groupIds.delete(data.groupId);
    this.broadcastOnlineUsers(data.groupId);
  }

  // Emite evento para todos os membros de um grupo
  emitToGroup(groupId: string, event: SocketEvent, data: any) {
    this.server.to(`group:${groupId}`).emit(event, data);
  }

  private broadcastOnlineUsers(groupId: string) {
    const onlineUserIds = new Set<string>();
    for (const [, userData] of this.connectedUsers) {
      if (userData.groupIds.has(groupId)) {
        onlineUserIds.add(userData.userId);
      }
    }
    this.server
      .to(`group:${groupId}`)
      .emit(SocketEvent.ONLINE_USERS, { groupId, userIds: [...onlineUserIds] });
  }
}
