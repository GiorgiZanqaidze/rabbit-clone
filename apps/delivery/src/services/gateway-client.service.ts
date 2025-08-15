import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class GatewayClientService {
  private gatewayUrl: string;

  constructor(private configService: ConfigService) {
    this.gatewayUrl = this.configService.get<string>(
      'GATEWAY_URL',
      'http://localhost:3001',
    );
  }

  async deliverMessage(clientId: string, message: any): Promise<void> {
    try {
      await axios.post(`${this.gatewayUrl}/api/internal/deliver`, {
        clientId,
        message,
      });
    } catch (error) {
      console.error(
        `Failed to deliver message to client ${clientId}:`,
        error.message,
      );
      throw error;
    }
  }
}

