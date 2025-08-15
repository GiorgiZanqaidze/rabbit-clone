import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import {
  Exchange,
  Queue,
  Message,
  QueueMessage,
  PublishMessage,
  MessageState,
  REDIS_KEYS,
} from '@app/shared';
import { RoutingService } from './routing.service';
import { RedisService } from './redis.service';
import { DeduplicationService } from './deduplication.service';

@Injectable()
export class MessageService {
  constructor(
    @InjectRepository(Exchange)
    private exchangeRepository: Repository<Exchange>,
    @InjectRepository(Queue)
    private queueRepository: Repository<Queue>,
    @InjectRepository(Message)
    private messageRepository: Repository<Message>,
    @InjectRepository(QueueMessage)
    private queueMessageRepository: Repository<QueueMessage>,
    private routingService: RoutingService,
    private redisService: RedisService,
    private deduplicationService: DeduplicationService,
  ) {}

  async publishMessage(publishMessage: PublishMessage): Promise<string> {
    // Check for deduplication
    if (publishMessage.dedupKey) {
      const isDuplicate = await this.deduplicationService.isDuplicate(
        publishMessage.dedupKey,
      );
      if (isDuplicate) {
        console.log(`Duplicate message ignored: ${publishMessage.dedupKey}`);
        return publishMessage.messageId || 'duplicate';
      }
    }

    // Find exchange
    const exchange = await this.exchangeRepository.findOne({
      where: { name: publishMessage.exchange },
    });

    if (!exchange) {
      throw new Error(`Exchange not found: ${publishMessage.exchange}`);
    }

    // Create message
    const messageId = publishMessage.messageId || uuidv4();
    const deliverAfterAt = publishMessage.delayMs
      ? new Date(Date.now() + publishMessage.delayMs)
      : new Date();

    const message = this.messageRepository.create({
      id: messageId,
      exchangeId: exchange.id,
      payload: publishMessage.payload,
      headers: publishMessage.headers,
      routingKey: publishMessage.routingKey,
      dedupKey: publishMessage.dedupKey,
      ttlMs: publishMessage.ttlMs,
      deliverAfterAt,
    });

    await this.messageRepository.save(message);

    // Route message to queues
    const queueIds = await this.routingService.route(
      exchange.name,
      publishMessage.routingKey,
    );

    if (queueIds.length === 0) {
      console.log(
        `No queues found for routing key: ${publishMessage.routingKey}`,
      );
      return messageId;
    }

    // Create queue messages and add to Redis
    for (const queueId of queueIds) {
      const queueMessage = this.queueMessageRepository.create({
        queueId,
        messageId: message.id,
        state: MessageState.ENQUEUED,
        availableAt: deliverAfterAt,
        attempts: 0,
      });

      await this.queueMessageRepository.save(queueMessage);

      // Add to Redis sorted set for delivery
      const score = deliverAfterAt.getTime();
      await this.redisService.zadd(
        REDIS_KEYS.QUEUE_READY(queueId),
        score,
        queueMessage.id,
      );
    }

    // Mark as deduplicated if needed
    if (publishMessage.dedupKey) {
      await this.deduplicationService.markAsDuplicate(publishMessage.dedupKey);
    }

    return messageId;
  }

  async ackMessage(queueId: string, deliveryTag: string): Promise<void> {
    const queueMessage = await this.queueMessageRepository.findOne({
      where: {
        queueId,
        deliveryTag,
        state: MessageState.IN_FLIGHT,
      },
    });

    if (!queueMessage) {
      throw new Error('Message not found or not in flight');
    }

    // Mark as acked
    queueMessage.state = MessageState.ACKED;
    await this.queueMessageRepository.save(queueMessage);

    // Remove from in-flight set
    await this.redisService.srem(
      REDIS_KEYS.QUEUE_INFLIGHT(queueId),
      queueMessage.id,
    );
  }

  async nackMessage(
    queueId: string,
    deliveryTag: string,
    requeue: boolean = true,
  ): Promise<void> {
    const queueMessage = await this.queueMessageRepository.findOne({
      where: {
        queueId,
        deliveryTag,
        state: MessageState.IN_FLIGHT,
      },
      relations: ['queue'],
    });

    if (!queueMessage) {
      throw new Error('Message not found or not in flight');
    }

    // Remove from in-flight set
    await this.redisService.srem(
      REDIS_KEYS.QUEUE_INFLIGHT(queueId),
      queueMessage.id,
    );

    if (requeue && queueMessage.attempts < 3) {
      // Calculate backoff delay
      const backoffMs = Math.min(
        1000 * Math.pow(2, queueMessage.attempts),
        60000,
      );
      const availableAt = new Date(Date.now() + backoffMs);

      queueMessage.state = MessageState.ENQUEUED;
      queueMessage.availableAt = availableAt;
      queueMessage.attempts += 1;
      queueMessage.deliveryTag = null;

      await this.queueMessageRepository.save(queueMessage);

      // Re-add to ready queue with backoff
      await this.redisService.zadd(
        REDIS_KEYS.QUEUE_READY(queueId),
        availableAt.getTime(),
        queueMessage.id,
      );
    } else {
      // Move to DLQ if max attempts reached or no requeue
      queueMessage.state = MessageState.DEAD;
      await this.queueMessageRepository.save(queueMessage);

      // Move to DLQ if configured
      if (queueMessage.queue.dlqQueueId) {
        const dlqMessage = this.queueMessageRepository.create({
          queueId: queueMessage.queue.dlqQueueId,
          messageId: queueMessage.messageId,
          state: MessageState.ENQUEUED,
          availableAt: new Date(),
          attempts: 0,
        });

        await this.queueMessageRepository.save(dlqMessage);

        await this.redisService.zadd(
          REDIS_KEYS.QUEUE_READY(queueMessage.queue.dlqQueueId),
          Date.now(),
          dlqMessage.id,
        );
      }
    }
  }
}

