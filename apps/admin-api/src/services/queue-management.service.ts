import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Queue,
  Message,
  QueueMessage,
  MessageState,
  REDIS_KEYS,
} from '@app/shared';
import { RedisService } from './redis.service';

@Injectable()
export class QueueManagementService {
  constructor(
    @InjectRepository(Queue)
    private queueRepository: Repository<Queue>,
    @InjectRepository(Message)
    private messageRepository: Repository<Message>,
    @InjectRepository(QueueMessage)
    private queueMessageRepository: Repository<QueueMessage>,
    private redisService: RedisService,
  ) {}

  async peekMessages(queueName: string, limit: number = 10) {
    try {
      const queue = await this.queueRepository.findOne({
        where: { name: queueName },
      });

      if (!queue) {
        return { success: false, error: 'Queue not found' };
      }

      const queueMessages = await this.queueMessageRepository.find({
        where: {
          queueId: queue.id,
          state: MessageState.ENQUEUED,
        },
        relations: ['message', 'message.exchange'],
        order: { createdAt: 'ASC' },
        take: limit,
      });

      const messages = queueMessages.map((qm) => ({
        id: qm.id,
        messageId: qm.messageId,
        payload: qm.message.payload,
        headers: qm.message.headers,
        routingKey: qm.message.routingKey,
        exchange: qm.message.exchange.name,
        availableAt: qm.availableAt,
        attempts: qm.attempts,
        createdAt: qm.createdAt,
      }));

      return {
        success: true,
        queueName,
        messages,
        total: messages.length,
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async purgeQueue(queueName: string) {
    try {
      const queue = await this.queueRepository.findOne({
        where: { name: queueName },
      });

      if (!queue) {
        return { success: false, error: 'Queue not found' };
      }

      // Delete all enqueued queue messages
      const result = await this.queueMessageRepository.delete({
        queueId: queue.id,
        state: MessageState.ENQUEUED,
      });

      // Clear Redis queue
      await this.redisService.del(REDIS_KEYS.QUEUE_READY(queue.id));

      return {
        success: true,
        queueName,
        purgedCount: result.affected || 0,
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async requeueMessages(
    queueName: string,
    messageIds?: string[],
    fromDlq: boolean = false,
  ) {
    try {
      const queue = await this.queueRepository.findOne({
        where: { name: queueName },
      });

      if (!queue) {
        return { success: false, error: 'Queue not found' };
      }

      let queueMessages: QueueMessage[];

      if (messageIds && messageIds.length > 0) {
        // Requeue specific messages
        queueMessages = await this.queueMessageRepository.find({
          where: {
            queueId: queue.id,
            id: { $in: messageIds } as any,
            state: fromDlq ? MessageState.DEAD : MessageState.ENQUEUED,
          },
        });
      } else {
        // Requeue all messages
        queueMessages = await this.queueMessageRepository.find({
          where: {
            queueId: queue.id,
            state: fromDlq ? MessageState.DEAD : MessageState.ENQUEUED,
          },
        });
      }

      let requeuedCount = 0;

      for (const queueMessage of queueMessages) {
        queueMessage.state = MessageState.ENQUEUED;
        queueMessage.availableAt = new Date();
        queueMessage.attempts = 0;
        queueMessage.deliveryTag = null;
        queueMessage.lastError = null;

        await this.queueMessageRepository.save(queueMessage);

        // Add back to Redis queue
        await this.redisService.zadd(
          REDIS_KEYS.QUEUE_READY(queue.id),
          Date.now(),
          queueMessage.id,
        );

        requeuedCount++;
      }

      return {
        success: true,
        queueName,
        requeuedCount,
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getDlqMessages(queueName: string, limit: number = 10) {
    try {
      const queue = await this.queueRepository.findOne({
        where: { name: queueName },
        relations: ['dlqQueue'],
      });

      if (!queue) {
        return { success: false, error: 'Queue not found' };
      }

      if (!queue.dlqQueue) {
        return { success: false, error: 'Queue has no DLQ configured' };
      }

      const dlqMessages = await this.queueMessageRepository.find({
        where: {
          queueId: queue.dlqQueue.id,
          state: MessageState.ENQUEUED,
        },
        relations: ['message', 'message.exchange'],
        order: { createdAt: 'DESC' },
        take: limit,
      });

      const messages = dlqMessages.map((qm) => ({
        id: qm.id,
        messageId: qm.messageId,
        payload: qm.message.payload,
        headers: qm.message.headers,
        routingKey: qm.message.routingKey,
        exchange: qm.message.exchange.name,
        attempts: qm.attempts,
        lastError: qm.lastError,
        createdAt: qm.createdAt,
      }));

      return {
        success: true,
        queueName,
        dlqName: queue.dlqQueue.name,
        messages,
        total: messages.length,
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getQueueStats(queueName: string) {
    try {
      const queue = await this.queueRepository.findOne({
        where: { name: queueName },
        relations: ['queueMessages', 'consumers'],
      });

      if (!queue) {
        return { success: false, error: 'Queue not found' };
      }

      const stats = {
        queueName,
        totalMessages: queue.queueMessages.length,
        enqueuedMessages: queue.queueMessages.filter(
          (qm) => qm.state === MessageState.ENQUEUED,
        ).length,
        inFlightMessages: queue.queueMessages.filter(
          (qm) => qm.state === MessageState.IN_FLIGHT,
        ).length,
        ackedMessages: queue.queueMessages.filter(
          (qm) => qm.state === MessageState.ACKED,
        ).length,
        deadMessages: queue.queueMessages.filter(
          (qm) => qm.state === MessageState.DEAD,
        ).length,
        activeConsumers: queue.consumers.filter((c) => c.active).length,
        totalConsumers: queue.consumers.length,
        durable: queue.durable,
        exclusive: queue.exclusive,
        autoDelete: queue.autoDelete,
        maxLength: queue.maxLength,
        maxBytes: queue.maxBytes,
        hasDlq: !!queue.dlqQueueId,
      };

      // Get queue depth from Redis
      const queueDepth = await this.redisService.zcard(
        REDIS_KEYS.QUEUE_READY(queue.id),
      );
      stats['queueDepth'] = queueDepth;

      return {
        success: true,
        stats,
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}

