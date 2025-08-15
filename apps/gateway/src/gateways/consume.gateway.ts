import {
  WebSocketGateway,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { UseGuards } from '@nestjs/common';
import { WsJwtGuard } from '../guards/ws-jwt.guard';
import { BrokerCoreService } from '../services/broker-core.service';
import { ConsumeService } from '../services/consume.service';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
@UseGuards(WsJwtGuard)
export class ConsumeGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  constructor(
    private readonly brokerCore: BrokerCoreService,
    private readonly consumeService: ConsumeService,
  ) {}

  async handleConnection(client: Socket) {
    console.log(`Client connected: ${client.id}`);
  }

  async handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
    await this.consumeService.unregisterConsumer(client.id);
  }

  @SubscribeMessage('subscribe')
  async handleSubscribe(
    @MessageBody() data: { queueName: string; prefetch?: number },
    @ConnectedSocket() client: Socket,
  ) {
    try {
      await this.consumeService.registerConsumer({
        clientId: client.id,
        queueName: data.queueName,
        prefetch: data.prefetch || 1,
        socket: client,
      });

      client.emit('subscribed', {
        success: true,
        queueName: data.queueName,
      });
    } catch (error) {
      client.emit('error', {
        success: false,
        error: error.message,
      });
    }
  }

  @SubscribeMessage('ack')
  async handleAck(
    @MessageBody() data: { deliveryTag: string },
    @ConnectedSocket() client: Socket,
  ) {
    try {
      await this.consumeService.ackMessage(client.id, data.deliveryTag);
      client.emit('ack_result', {
        success: true,
        deliveryTag: data.deliveryTag,
      });
    } catch (error) {
      client.emit('error', {
        success: false,
        error: error.message,
        deliveryTag: data.deliveryTag,
      });
    }
  }

  @SubscribeMessage('nack')
  async handleNack(
    @MessageBody() data: { deliveryTag: string; requeue?: boolean },
    @ConnectedSocket() client: Socket,
  ) {
    try {
      await this.consumeService.nackMessage(
        client.id,
        data.deliveryTag,
        data.requeue,
      );
      client.emit('nack_result', {
        success: true,
        deliveryTag: data.deliveryTag,
      });
    } catch (error) {
      client.emit('error', {
        success: false,
        error: error.message,
        deliveryTag: data.deliveryTag,
      });
    }
  }
}

