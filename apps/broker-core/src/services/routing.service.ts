import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Exchange, Queue, Binding, ExchangeType } from '@app/shared';
import { isTopicMatch } from '@app/shared';

@Injectable()
export class RoutingService {
  constructor(
    @InjectRepository(Exchange)
    private exchangeRepository: Repository<Exchange>,
    @InjectRepository(Queue)
    private queueRepository: Repository<Queue>,
    @InjectRepository(Binding)
    private bindingRepository: Repository<Binding>,
  ) {}

  async route(exchangeName: string, routingKey: string): Promise<string[]> {
    const exchange = await this.exchangeRepository.findOne({
      where: { name: exchangeName },
    });

    if (!exchange) {
      throw new Error(`Exchange not found: ${exchangeName}`);
    }

    switch (exchange.type) {
      case ExchangeType.DIRECT:
        return this.routeDirect(exchange.id, routingKey);

      case ExchangeType.TOPIC:
        return this.routeTopic(exchange.id, routingKey);

      case ExchangeType.FANOUT:
        return this.routeFanout(exchange.id);

      default:
        throw new Error(`Unsupported exchange type: ${exchange.type}`);
    }
  }

  private async routeDirect(
    exchangeId: string,
    routingKey: string,
  ): Promise<string[]> {
    const bindings = await this.bindingRepository.find({
      where: {
        exchangeId,
        routingKey,
      },
    });

    return bindings.map((binding) => binding.queueId);
  }

  private async routeTopic(
    exchangeId: string,
    routingKey: string,
  ): Promise<string[]> {
    const bindings = await this.bindingRepository.find({
      where: { exchangeId },
    });

    const matchingBindings = bindings.filter((binding) =>
      isTopicMatch(binding.routingKey, routingKey),
    );

    return matchingBindings.map((binding) => binding.queueId);
  }

  private async routeFanout(exchangeId: string): Promise<string[]> {
    const bindings = await this.bindingRepository.find({
      where: { exchangeId },
    });

    return bindings.map((binding) => binding.queueId);
  }
}

