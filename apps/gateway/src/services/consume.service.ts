import { Injectable } from '@nestjs/common';
import { Socket } from 'socket.io';
import { BrokerCoreService } from './broker-core.service';

interface ConsumerInfo {
  clientId: string;
  queueName: string;
  prefetch: number;
  socket: Socket;
}

@Injectable()
export class ConsumeService {
  private consumers = new Map<string, ConsumerInfo>();

  constructor(private brokerCore: BrokerCoreService) {}

  async registerConsumer(consumerInfo: ConsumerInfo): Promise<void> {
    this.consumers.set(consumerInfo.clientId, consumerInfo);

    // Register consumer with broker core
    await this.brokerCore.createConsumer({
      clientId: consumerInfo.clientId,
      queueName: consumerInfo.queueName,
      prefetch: consumerInfo.prefetch,
    });
  }

  async unregisterConsumer(clientId: string): Promise<void> {
    const consumer = this.consumers.get(clientId);
    if (consumer) {
      this.consumers.delete(clientId);

      // Unregister consumer from broker core
      await this.brokerCore.removeConsumer(clientId);
    }
  }

  async ackMessage(clientId: string, deliveryTag: string): Promise<void> {
    const consumer = this.consumers.get(clientId);
    if (!consumer) {
      throw new Error('Consumer not found');
    }

    await this.brokerCore.ackMessage({
      clientId,
      deliveryTag,
      queueName: consumer.queueName,
    });
  }

  async nackMessage(
    clientId: string,
    deliveryTag: string,
    requeue: boolean = true,
  ): Promise<void> {
    const consumer = this.consumers.get(clientId);
    if (!consumer) {
      throw new Error('Consumer not found');
    }

    await this.brokerCore.nackMessage({
      clientId,
      deliveryTag,
      queueName: consumer.queueName,
      requeue,
    });
  }

  getConsumer(clientId: string): ConsumerInfo | undefined {
    return this.consumers.get(clientId);
  }

  deliverMessage(clientId: string, message: any): void {
    const consumer = this.consumers.get(clientId);
    if (consumer && consumer.socket.connected) {
      consumer.socket.emit('message', message);
    }
  }
}

