import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Queue,
  Message,
  QueueMessage,
  Consumer,
  MessageState,
  REDIS_KEYS,
  DEFAULT_CONFIG,
  generateDeliveryTag,
} from '@app/shared';
import { RedisService } from './redis.service';
import { GatewayClientService } from './gateway-client.service';

@Injectable()
export class DeliveryService implements OnModuleDestroy {
  private deliveryInterval: NodeJS.Timeout;
  private isRunning = false;

  constructor(
    @InjectRepository(Queue)
    private queueRepository: Repository<Queue>,
    @InjectRepository(Message)
    private messageRepository: Repository<Message>,
    @InjectRepository(QueueMessage)
    private queueMessageRepository: Repository<QueueMessage>,
    @InjectRepository(Consumer)
    private consumerRepository: Repository<Consumer>,
    private redisService: RedisService,
    private gatewayClient: GatewayClientService,
  ) {}

  async startDelivery(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    console.log('Starting delivery service...');

    this.deliveryInterval = setInterval(
      () => this.processDeliveries(),
      DEFAULT_CONFIG.DELIVERY_POLL_INTERVAL_MS,
    );
  }

  async stopDelivery(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;

    if (this.deliveryInterval) {
      clearInterval(this.deliveryInterval);
    }

    console.log('Delivery service stopped');
  }

  onModuleDestroy() {
    this.stopDelivery();
  }

  private async processDeliveries(): Promise<void> {
    try {
      const queues = await this.queueRepository.find();

      for (const queue of queues) {
        await this.processQueueDeliveries(queue);
      }
    } catch (error) {
      console.error('Error in delivery process:', error);
    }
  }

  private async processQueueDeliveries(queue: Queue): Promise<void> {
    // Get active consumers for this queue
    const consumers = await this.consumerRepository.find({
      where: {
        queueId: queue.id,
        active: true,
      },
    });

    if (consumers.length === 0) {
      return;
    }

    // Get ready messages from Redis
    const now = Date.now();
    const readyMessageIds = await this.redisService.zrangebyscore(
      REDIS_KEYS.QUEUE_READY(queue.id),
      0,
      now,
      10, // Limit batch size
    );

    if (readyMessageIds.length === 0) {
      return;
    }

    // Round-robin delivery to consumers
    let consumerIndex = 0;

    for (const messageId of readyMessageIds) {
      const consumer = consumers[consumerIndex % consumers.length];
      consumerIndex++;

      // Check consumer prefetch limit
      const inFlightCount = await this.getConsumerInFlightCount(consumer.id);
      if (inFlightCount >= consumer.prefetch) {
        continue;
      }

      await this.deliverMessage(queue, messageId, consumer);
    }
  }

  private async deliverMessage(
    queue: Queue,
    queueMessageId: string,
    consumer: Consumer,
  ): Promise<void> {
    try {
      // Get queue message with message data
      const queueMessage = await this.queueMessageRepository.findOne({
        where: { id: queueMessageId },
        relations: ['message', 'message.exchange'],
      });

      if (!queueMessage || queueMessage.state !== MessageState.ENQUEUED) {
        // Remove from ready queue if not valid
        await this.redisService.zrem(
          REDIS_KEYS.QUEUE_READY(queue.id),
          queueMessageId,
        );
        return;
      }

      // Check TTL
      if (queueMessage.message.ttlMs) {
        const messageAge =
          Date.now() - queueMessage.message.createdAt.getTime();
        if (messageAge > queueMessage.message.ttlMs) {
          // Message expired, move to DLQ or delete
          await this.handleExpiredMessage(queueMessage);
          await this.redisService.zrem(
            REDIS_KEYS.QUEUE_READY(queue.id),
            queueMessageId,
          );
          return;
        }
      }

      // Generate delivery tag
      const deliveryTag = generateDeliveryTag();

      // Update queue message state
      queueMessage.state = MessageState.IN_FLIGHT;
      queueMessage.deliveryTag = deliveryTag;
      await this.queueMessageRepository.save(queueMessage);

      // Move from ready to in-flight
      await this.redisService.zrem(
        REDIS_KEYS.QUEUE_READY(queue.id),
        queueMessageId,
      );
      await this.redisService.sadd(
        REDIS_KEYS.QUEUE_INFLIGHT(queue.id),
        queueMessageId,
      );

      // Prepare message for delivery
      const deliveryMessage = {
        deliveryTag,
        payload: queueMessage.message.payload,
        headers: queueMessage.message.headers,
        routingKey: queueMessage.message.routingKey,
        exchange: queueMessage.message.exchange.name,
        queueName: queue.name,
      };

      // Send to consumer via gateway
      await this.gatewayClient.deliverMessage(
        consumer.clientId,
        deliveryMessage,
      );

      console.log(
        `Delivered message ${queueMessage.id} to consumer ${consumer.clientId}`,
      );
    } catch (error) {
      console.error(`Failed to deliver message ${queueMessageId}:`, error);
    }
  }

  private async getConsumerInFlightCount(consumerId: string): Promise<number> {
    const consumer = await this.consumerRepository.findOne({
      where: { id: consumerId },
    });

    if (!consumer) {
      return 0;
    }

    const inFlightMessages = await this.redisService.smembers(
      REDIS_KEYS.QUEUE_INFLIGHT(consumer.queueId),
    );

    // Count messages for this consumer
    let count = 0;
    for (const messageId of inFlightMessages) {
      const queueMessage = await this.queueMessageRepository.findOne({
        where: {
          id: messageId,
          state: MessageState.IN_FLIGHT,
        },
        relations: ['queue', 'queue.consumers'],
      });

      if (queueMessage?.queue.consumers.some((c) => c.id === consumerId)) {
        count++;
      }
    }

    return count;
  }

  private async handleExpiredMessage(
    queueMessage: QueueMessage,
  ): Promise<void> {
    queueMessage.state = MessageState.DEAD;
    await this.queueMessageRepository.save(queueMessage);

    // Move to DLQ if configured
    const queue = await this.queueRepository.findOne({
      where: { id: queueMessage.queueId },
    });

    if (queue?.dlqQueueId) {
      const dlqMessage = this.queueMessageRepository.create({
        queueId: queue.dlqQueueId,
        messageId: queueMessage.messageId,
        state: MessageState.ENQUEUED,
        availableAt: new Date(),
        attempts: 0,
      });

      await this.queueMessageRepository.save(dlqMessage);

      await this.redisService.zadd(
        REDIS_KEYS.QUEUE_READY(queue.dlqQueueId),
        Date.now(),
        dlqMessage.id,
      );
    }
  }
}

