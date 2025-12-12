import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';

@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
  },
})
export class WebsocketGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(WebsocketGateway.name);

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('subscribe')
  handleSubscribe(
    @ConnectedSocket() client: Socket,
    @MessageBody() taskId: string,
  ) {
    client.join(`task:${taskId}`);
    this.logger.log(`Client ${client.id} subscribed to task: ${taskId}`);
    return { event: 'subscribed', taskId };
  }

  @SubscribeMessage('unsubscribe')
  handleUnsubscribe(
    @ConnectedSocket() client: Socket,
    @MessageBody() taskId: string,
  ) {
    client.leave(`task:${taskId}`);
    this.logger.log(`Client ${client.id} unsubscribed from task: ${taskId}`);
    return { event: 'unsubscribed', taskId };
  }

  emitTaskUpdate(taskId: string, data: Record<string, unknown>) {
    this.server.to(`task:${taskId}`).emit('taskUpdate', {
      taskId,
      ...data,
      timestamp: new Date().toISOString(),
    });
  }
}
