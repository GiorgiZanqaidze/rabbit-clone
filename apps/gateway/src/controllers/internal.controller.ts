import { Controller, Post, Body } from '@nestjs/common';
import { ConsumeService } from '../services/consume.service';

@Controller('api/internal')
export class InternalController {
  constructor(private readonly consumeService: ConsumeService) {}

  @Post('deliver')
  async deliverMessage(@Body() data: { clientId: string; message: any }) {
    try {
      this.consumeService.deliverMessage(data.clientId, data.message);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}

