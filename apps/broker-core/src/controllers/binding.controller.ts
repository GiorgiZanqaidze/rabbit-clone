import { Controller, Post, Get, Body, Delete, Param } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Exchange, Queue, Binding, BindingConfig } from '@app/shared';

@Controller('api/bindings')
export class BindingController {
  constructor(
    @InjectRepository(Exchange)
    private exchangeRepository: Repository<Exchange>,
    @InjectRepository(Queue)
    private queueRepository: Repository<Queue>,
    @InjectRepository(Binding)
    private bindingRepository: Repository<Binding>,
  ) {}

  @Post()
  async createBinding(@Body() config: BindingConfig) {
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
        return { success: true, binding: existingBinding };
      }

      const binding = this.bindingRepository.create({
        exchangeId: exchange.id,
        queueId: queue.id,
        routingKey: config.routingKey,
      });

      const savedBinding = await this.bindingRepository.save(binding);
      return { success: true, binding: savedBinding };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  @Get()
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

  @Delete(':id')
  async deleteBinding(@Param('id') id: string) {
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

