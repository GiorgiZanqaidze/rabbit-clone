import { Controller, Post, Get, Body, Param } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Queue, QueueConfig } from '@app/shared';

@Controller('api/queues')
export class QueueController {
  constructor(
    @InjectRepository(Queue)
    private queueRepository: Repository<Queue>,
  ) {}

  @Post()
  async createQueue(@Body() config: QueueConfig) {
    try {
      const existingQueue = await this.queueRepository.findOne({
        where: { name: config.name },
      });

      if (existingQueue) {
        return { success: true, queue: existingQueue };
      }

      let dlqQueue = null;
      if (config.dlqName) {
        dlqQueue = await this.queueRepository.findOne({
          where: { name: config.dlqName },
        });

        if (!dlqQueue) {
          // Create DLQ if it doesn't exist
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
      return { success: true, queue: savedQueue };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  @Get()
  async listQueues() {
    try {
      const queues = await this.queueRepository.find({
        relations: ['dlqQueue'],
      });
      return { success: true, queues };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  @Get(':name')
  async getQueue(@Param('name') name: string) {
    try {
      const queue = await this.queueRepository.findOne({
        where: { name },
        relations: ['bindings', 'bindings.exchange', 'dlqQueue', 'consumers'],
      });

      if (!queue) {
        return { success: false, error: 'Queue not found' };
      }

      return { success: true, queue };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}

