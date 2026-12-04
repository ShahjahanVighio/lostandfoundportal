import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: 'http://localhost:5173',
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly onlineUsers = new Map<number, Set<string>>();

  constructor(private readonly jwtService: JwtService) {}

  private broadcastPresence() {
    this.server?.emit('presence:update', {
      onlineUserIds: Array.from(this.onlineUsers.keys()),
    });
  }

  handleConnection(client: Socket) {
    const rawToken =
      (client.handshake.auth?.token as string) ||
      (client.handshake.query?.token as string);

    if (!rawToken) {
      client.disconnect(true);
      return;
    }

    try {
      const payload = this.jwtService.verify(rawToken);
      const userId = Number(payload.sub);
      client.data.userId = userId;
      client.join(`user:${userId}`);

      if (!this.onlineUsers.has(userId)) {
        this.onlineUsers.set(userId, new Set());
      }
      this.onlineUsers.get(userId)!.add(client.id);
      this.broadcastPresence();

      this.logger.debug(`Socket connected for user:${userId}`);
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    const userId = client.data?.userId as number | undefined;
    if (userId) {
      const sockets = this.onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(client.id);
        if (sockets.size === 0) {
          this.onlineUsers.delete(userId);
        }
      }
      this.broadcastPresence();
      this.logger.debug(`Socket disconnected for user:${userId}`);
    }
  }

  @SubscribeMessage('chat:typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { recipientId?: number; conversationId?: number },
  ) {
    const userId = client.data?.userId;
    if (!userId || !payload?.recipientId || !payload?.conversationId) return;
    this.server?.to(`user:${Number(payload.recipientId)}`).emit('chat:typing', {
      userId,
      conversationId: Number(payload.conversationId),
    });
  }

  @SubscribeMessage('chat:stop_typing')
  handleStopTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { recipientId?: number; conversationId?: number },
  ) {
    const userId = client.data?.userId;
    if (!userId || !payload?.recipientId || !payload?.conversationId) return;
    this.server?.to(`user:${Number(payload.recipientId)}`).emit('chat:stop_typing', {
      userId,
      conversationId: Number(payload.conversationId),
    });
  }

  emitDirectMessage(recipientUserId: number, payload: any) {
    this.server?.to(`user:${recipientUserId}`).emit('chat:event', payload);
  }

  emitNotification(userId: number, notification: any) {
    this.server?.to(`user:${userId}`).emit('notification:new', notification);
  }

  emitCommentUpdate(itemType: string, itemId: number) {
    this.server?.emit('comment:update', { itemType, itemId });
  }
}
