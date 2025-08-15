import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { PublishMessage } from '@app/shared';

@Injectable()
export class BrokerCoreService {
  private brokerCoreUrl: string;

  constructor(private configService: ConfigService) {
    this.brokerCoreUrl = this.configService.get<string>(
      'BROKER_CORE_URL',
      'http://localhost:3002',
    );
  }

  async publish(message: PublishMessage): Promise<void> {
    try {
      await axios.post(`${this.brokerCoreUrl}/api/publish`, message);
    } catch (error) {
      throw new Error(`Failed to publish message: ${error.message}`);
    }
  }

  async createExchange(config: any): Promise<void> {
    try {
      await axios.post(`${this.brokerCoreUrl}/api/exchanges`, config);
    } catch (error) {
      throw new Error(`Failed to create exchange: ${error.message}`);
    }
  }

  async createQueue(config: any): Promise<void> {
    try {
      await axios.post(`${this.brokerCoreUrl}/api/queues`, config);
    } catch (error) {
      throw new Error(`Failed to create queue: ${error.message}`);
    }
  }

  async createBinding(config: any): Promise<void> {
    try {
      await axios.post(`${this.brokerCoreUrl}/api/bindings`, config);
    } catch (error) {
      throw new Error(`Failed to create binding: ${error.message}`);
    }
  }

  async createConsumer(config: any): Promise<void> {
    try {
      await axios.post(`${this.brokerCoreUrl}/api/consumers`, config);
    } catch (error) {
      throw new Error(`Failed to create consumer: ${error.message}`);
    }
  }

  async removeConsumer(clientId: string): Promise<void> {
    try {
      await axios.delete(`${this.brokerCoreUrl}/api/consumers/${clientId}`);
    } catch (error) {
      throw new Error(`Failed to remove consumer: ${error.message}`);
    }
  }

  async ackMessage(config: any): Promise<void> {
    try {
      await axios.post(`${this.brokerCoreUrl}/api/consumers/ack`, config);
    } catch (error) {
      throw new Error(`Failed to ack message: ${error.message}`);
    }
  }

  async nackMessage(config: any): Promise<void> {
    try {
      await axios.post(`${this.brokerCoreUrl}/api/consumers/nack`, config);
    } catch (error) {
      throw new Error(`Failed to nack message: ${error.message}`);
    }
  }
}
