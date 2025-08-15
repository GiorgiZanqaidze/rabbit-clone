import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Exchange,
  Queue,
  Binding,
  ExchangeConfig,
  QueueConfig,
  BindingConfig,
} from '@app/shared';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(Exchange)
    private exchangeRepository: Repository<Exchange>,
    @InjectRepository(Queue)
    private queueRepository: Repository<Queue>,
    @InjectRepository(Binding)
    private bindingRepository: Repository<Binding>,
  ) {}

  // Exchange operations
  async createExchange(config: ExchangeConfig) {
    try {
      const existingExchange = await this.exchangeRepository.findOne({
        where: { name: config.name },
      });

      if (existingExchange) {
        return { success: true, exchange: existingExchange, created: false };
      }

      const exchange = this.exchangeRepository.create({
        name: config.name,
        type: config.type,
        durable: config.durable ?? true,
      });

      const savedExchange = await this.exchangeRepository.save(exchange);
      return { success: true, exchange: savedExchange, created: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async listExchanges() {
    try {
      const exchanges = await this.exchangeRepository.find({
        relations: ['bindings'],
      });
      return { success: true, exchanges };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getExchange(name: string) {
    try {
      const exchange = await this.exchangeRepository.findOne({
        where: { name },
        relations: ['bindings', 'bindings.queue', 'messages'],
      });

      if (!exchange) {
        return { success: false, error: 'Exchange not found' };
      }

      return { success: true, exchange };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async deleteExchange(name: string) {
    try {
      const exchange = await this.exchangeRepository.findOne({
        where: { name },
      });

      if (!exchange) {
        return { success: false, error: 'Exchange not found' };
      }

      await this.exchangeRepository.remove(exchange);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // Queue operations
  async createQueue(config: QueueConfig) {
    try {
      const existingQueue = await this.queueRepository.findOne({
        where: { name: config.name },
      });

      if (existingQueue) {
        return { success: true, queue: existingQueue, created: false };
      }

      let dlqQueue = null;
      if (config.dlqName) {
        dlqQueue = await this.queueRepository.findOne({
          where: { name: config.dlqName },
        });

        if (!dlqQueue) {
          dlqQueue = this.queueRepository.create({
            name: config.dlqName,
            durable: true,
          });
          dlqQueue = await this.queueRepository.save(dlqQueue);
        }
      }

      const queue = this.queueRepository.create({
        name: config.name,
        durable: config.durable ?? true,
        exclusive: config.exclusive ?? false,
        autoDelete: config.autoDelete ?? false,
        maxLength: config.maxLength,
        maxBytes: config.maxBytes,
        dlqQueueId: dlqQueue?.id,
      });

      const savedQueue = await this.queueRepository.save(queue);
      return { success: true, queue: savedQueue, created: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async listQueues() {
    try {
      const queues = await this.queueRepository.find({
        relations: ['dlqQueue', 'bindings', 'consumers'],
      });
      return { success: true, queues };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getQueue(name: string) {
    try {
      const queue = await this.queueRepository.findOne({
        where: { name },
        relations: [
          'bindings',
          'bindings.exchange',
          'dlqQueue',
          'consumers',
          'queueMessages',
        ],
      });

      if (!queue) {
        return { success: false, error: 'Queue not found' };
      }

      return { success: true, queue };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async deleteQueue(name: string) {
    try {
      const queue = await this.queueRepository.findOne({
        where: { name },
      });

      if (!queue) {
        return { success: false, error: 'Queue not found' };
      }

      await this.queueRepository.remove(queue);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // Binding operations
  async createBinding(config: BindingConfig) {
    try {
      const exchange = await this.exchangeRepository.findOne({
        where: { name: config.exchangeName },
      });

      if (!exchange) {
        return {
          success: false,
          error: `Exchange not found: ${config.exchangeName}`,
        };
      }

      const queue = await this.queueRepository.findOne({
        where: { name: config.queueName },
      });

      if (!queue) {
        return {
          success: false,
          error: `Queue not found: ${config.queueName}`,
        };
      }

      const existingBinding = await this.bindingRepository.findOne({
        where: {
          exchangeId: exchange.id,
          queueId: queue.id,
          routingKey: config.routingKey,
        },
      });

      if (existingBinding) {
        return { success: true, binding: existingBinding, created: false };
      }

      const binding = this.bindingRepository.create({
        exchangeId: exchange.id,
        queueId: queue.id,
        routingKey: config.routingKey,
      });

      const savedBinding = await this.bindingRepository.save(binding);
      return { success: true, binding: savedBinding, created: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async listBindings() {
    try {
      const bindings = await this.bindingRepository.find({
        relations: ['exchange', 'queue'],
      });
      return { success: true, bindings };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async deleteBinding(id: string) {
    try {
      const result = await this.bindingRepository.delete(id);

      if (result.affected === 0) {
        return { success: false, error: 'Binding not found' };
      }

      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}

