import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Exchange,
  Queue,
  Message,
  QueueMessage,
  Consumer,
  MessageState,
} from '@app/shared';
import { RedisService } from './redis.service';

@Injectable()
export class MetricsService {
  constructor(
    @InjectRepository(Exchange)
    private exchangeRepository: Repository<Exchange>,
    @InjectRepository(Queue)
    private queueRepository: Repository<Queue>,
    @InjectRepository(Message)
    private messageRepository: Repository<Message>,
    @InjectRepository(QueueMessage)
    private queueMessageRepository: Repository<QueueMessage>,
    @InjectRepository(Consumer)
    private consumerRepository: Repository<Consumer>,
    private redisService: RedisService,
  ) {}

  async getOverallMetrics() {
    try {
      const totalExchanges = await this.exchangeRepository.count();
      const totalQueues = await this.queueRepository.count();
      const totalMessages = await this.messageRepository.count();
      const activeConsumers = await this.consumerRepository.count({
        where: { active: true },
      });

      const enqueuedMessages = await this.queueMessageRepository.count({
        where: { state: MessageState.ENQUEUED },
      });

      const inFlightMessages = await this.queueMessageRepository.count({
        where: { state: MessageState.IN_FLIGHT },
      });

      const deadMessages = await this.queueMessageRepository.count({
        where: { state: MessageState.DEAD },
      });

      return {
        success: true,
        metrics: {
          totalExchanges,
          totalQueues,
          totalMessages,
          activeConsumers,
          enqueuedMessages,
          inFlightMessages,
          deadMessages,
          timestamp: new Date().toISOString(),
        },
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getExchangeMetrics(exchangeName: string) {
    try {
      const exchange = await this.exchangeRepository.findOne({
        where: { name: exchangeName },
        relations: ['messages', 'bindings'],
      });

      if (!exchange) {
        return { success: false, error: 'Exchange not found' };
      }

      const totalMessages = exchange.messages.length;
      const totalBindings = exchange.bindings.length;

      // Get recent message count (last 24 hours)
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const recentMessages = await this.messageRepository.count({
        where: {
          exchangeId: exchange.id,
          createdAt: { $gte: yesterday } as any,
        },
      });

      return {
        success: true,
        metrics: {
          exchangeName,
          totalMessages,
          totalBindings,
          recentMessages,
          timestamp: new Date().toISOString(),
        },
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getQueueMetrics(queueName: string) {
    try {
      const queue = await this.queueRepository.findOne({
        where: { name: queueName },
        relations: ['queueMessages', 'consumers'],
      });

      if (!queue) {
        return { success: false, error: 'Queue not found' };
      }

      const totalMessages = queue.queueMessages.length;
      const enqueuedMessages = queue.queueMessages.filter(
        (qm) => qm.state === MessageState.ENQUEUED,
      ).length;
      const inFlightMessages = queue.queueMessages.filter(
        (qm) => qm.state === MessageState.IN_FLIGHT,
      ).length;
      const deadMessages = queue.queueMessages.filter(
        (qm) => qm.state === MessageState.DEAD,
      ).length;
      const activeConsumers = queue.consumers.filter((c) => c.active).length;

      // Get queue depth from Redis
      const queueDepth = await this.redisService.zcard(
        `queue:${queue.id}:ready`,
      );

      return {
        success: true,
        metrics: {
          queueName,
          totalMessages,
          enqueuedMessages,
          inFlightMessages,
          deadMessages,
          activeConsumers,
          queueDepth,
          timestamp: new Date().toISOString(),
        },
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getConsumerMetrics() {
    try {
      const consumers = await this.consumerRepository.find({
        relations: ['queue'],
      });

      const consumerMetrics = consumers.map((consumer) => ({
        id: consumer.id,
        clientId: consumer.clientId,
        queueName: consumer.queue.name,
        prefetch: consumer.prefetch,
        active: consumer.active,
        lastHeartbeat: consumer.lastHeartbeatAt,
        createdAt: consumer.createdAt,
      }));

      return {
        success: true,
        consumers: consumerMetrics,
        totalConsumers: consumers.length,
        activeConsumers: consumers.filter((c) => c.active).length,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getPrometheusMetrics() {
    try {
      const overallMetrics = await this.getOverallMetrics();

      if (!overallMetrics.success) {
        throw new Error(overallMetrics.error);
      }

      const metrics = overallMetrics.metrics;

      const prometheusFormat = `
# HELP rabbit_clone_exchanges_total Total number of exchanges
# TYPE rabbit_clone_exchanges_total gauge
rabbit_clone_exchanges_total ${metrics.totalExchanges}

# HELP rabbit_clone_queues_total Total number of queues
# TYPE rabbit_clone_queues_total gauge
rabbit_clone_queues_total ${metrics.totalQueues}

# HELP rabbit_clone_messages_total Total number of messages
# TYPE rabbit_clone_messages_total gauge
rabbit_clone_messages_total ${metrics.totalMessages}

# HELP rabbit_clone_consumers_active Active consumers
# TYPE rabbit_clone_consumers_active gauge
rabbit_clone_consumers_active ${metrics.activeConsumers}

# HELP rabbit_clone_messages_enqueued Enqueued messages
# TYPE rabbit_clone_messages_enqueued gauge
rabbit_clone_messages_enqueued ${metrics.enqueuedMessages}

# HELP rabbit_clone_messages_in_flight In-flight messages
# TYPE rabbit_clone_messages_in_flight gauge
rabbit_clone_messages_in_flight ${metrics.inFlightMessages}

# HELP rabbit_clone_messages_dead Dead letter messages
# TYPE rabbit_clone_messages_dead gauge
rabbit_clone_messages_dead ${metrics.deadMessages}
      `.trim();

      return prometheusFormat;
    } catch (error) {
      return `# Error generating metrics: ${error.message}`;
    }
  }
}

