import { Controller, Post, Delete, Body, Param } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Queue, Consumer } from '@app/shared';
import { MessageService } from '../services/message.service';

@Controller('api/consumers')
export class ConsumerController {
  constructor(
    @InjectRepository(Queue)
    private queueRepository: Repository<Queue>,
    @InjectRepository(Consumer)
    private consumerRepository: Repository<Consumer>,
    private messageService: MessageService,
  ) {}

  @Post()
  async createConsumer(
    @Body() data: { clientId: string; queueName: string; prefetch: number },
  ) {
    try {
      const queue = await this.queueRepository.findOne({
        where: { name: data.queueName },
      });

      if (!queue) {
        return { success: false, error: `Queue not found: ${data.queueName}` };
      }

      const existingConsumer = await this.consumerRepository.findOne({
        where: {
          queueId: queue.id,
          clientId: data.clientId,
        },
      });

      if (existingConsumer) {
        existingConsumer.prefetch = data.prefetch;
        existingConsumer.active = true;
        existingConsumer.lastHeartbeatAt = new Date();
        await this.consumerRepository.save(existingConsumer);
        return { success: true, consumer: existingConsumer };
      }

      const consumer = this.consumerRepository.create({
        queueId: queue.id,
        clientId: data.clientId,
        prefetch: data.prefetch,
        active: true,
        lastHeartbeatAt: new Date(),
      });

      const savedConsumer = await this.consumerRepository.save(consumer);
      return { success: true, consumer: savedConsumer };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  @Delete(':clientId')
  async removeConsumer(@Param('clientId') clientId: string) {
    try {
      const result = await this.consumerRepository.update(
        { clientId },
        { active: false },
      );

      if (result.affected === 0) {
        return { success: false, error: 'Consumer not found' };
      }

      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  @Post('ack')
  async ackMessage(
    @Body() data: { clientId: string; deliveryTag: string; queueName: string },
  ) {
    try {
      const queue = await this.queueRepository.findOne({
        where: { name: data.queueName },
      });

      if (!queue) {
        return { success: false, error: `Queue not found: ${data.queueName}` };
      }

      await this.messageService.ackMessage(queue.id, data.deliveryTag);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  @Post('nack')
  async nackMessage(
    @Body()
    data: {
      clientId: string;
      deliveryTag: string;
      queueName: string;
      requeue: boolean;
    },
  ) {
    try {
      const queue = await this.queueRepository.findOne({
        where: { name: data.queueName },
      });

      if (!queue) {
        return { success: false, error: `Queue not found: ${data.queueName}` };
      }

      await this.messageService.nackMessage(
        queue.id,
        data.deliveryTag,
        data.requeue,
      );
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}

