import { Controller, Post, Body } from '@nestjs/common';
import { MessageService } from '../services/message.service';
import { PublishMessage } from '@app/shared';

@Controller('api')
export class PublishController {
  constructor(private readonly messageService: MessageService) {}

  @Post('publish')
  async publish(@Body() publishMessage: PublishMessage) {
    try {
      const messageId =
        await this.messageService.publishMessage(publishMessage);
      return { success: true, messageId };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        messageId: publishMessage.messageId,
      };
    }
  }
}

