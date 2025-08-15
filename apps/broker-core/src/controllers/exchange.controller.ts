import { Controller, Post, Get, Body, Param } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Exchange, ExchangeConfig } from '@app/shared';

@Controller('api/exchanges')
export class ExchangeController {
  constructor(
    @InjectRepository(Exchange)
    private exchangeRepository: Repository<Exchange>,
  ) {}

  @Post()
  async createExchange(@Body() config: ExchangeConfig) {
    try {
      const existingExchange = await this.exchangeRepository.findOne({
        where: { name: config.name }
      });

      if (existingExchange) {
        return { success: true, exchange: existingExchange };
      }

      const exchange = this.exchangeRepository.create({
        name: config.name,
        type: config.type,
        durable: config.durable ?? true,
      });

      const savedExchange = await this.exchangeRepository.save(exchange);
      return { success: true, exchange: savedExchange };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  @Get()
  async listExchanges() {
    try {
      const exchanges = await this.exchangeRepository.find();
      return { success: true, exchanges };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  @Get(':name')
  async getExchange(@Param('name') name: string) {
    try {
      const exchange = await this.exchangeRepository.findOne({
        where: { name },
        relations: ['bindings', 'bindings.queue']
      });

      if (!exchange) {
        return { success: false, error: 'Exchange not found' };
      }

      return { success: true, exchange };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}

