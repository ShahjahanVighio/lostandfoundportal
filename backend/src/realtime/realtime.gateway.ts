import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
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

  constructor(private readonly jwtService: JwtService) {}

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
      this.logger.debug(`Socket connected for user:${userId}`);
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    if (client.data?.userId) {
      this.logger.debug(`Socket disconnected for user:${client.data.userId}`);
    }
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
