import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { PublishMessageDto } from '../dto/publish-message.dto';
import { BrokerCoreService } from '../services/broker-core.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';

@Controller('v1')
@UseGuards(JwtAuthGuard)
export class PublishController {
  constructor(private readonly brokerCore: BrokerCoreService) {}

  @Post('publish')
  async publish(@Body() publishDto: PublishMessageDto) {
    try {
      await this.brokerCore.publish(publishDto);
      return { success: true, messageId: publishDto.messageId };
    } catch (error) {
      return { 
        success: false, 
        error: error.message,
        messageId: publishDto.messageId 
      };
    }
  }
}

