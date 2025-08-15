import { Controller, Post, Get, Param, Query, Body } from '@nestjs/common';
import { QueueManagementService } from '../services/queue-management.service';

@Controller('v1/queues')
export class QueueManagementController {
  constructor(private readonly queueManagement: QueueManagementService) {}

  @Get(':name/peek')
  async peekMessages(
    @Param('name') queueName: string,
    @Query('limit') limit: number = 10,
  ) {
    return this.queueManagement.peekMessages(queueName, limit);
  }

  @Post(':name/purge')
  async purgeQueue(@Param('name') queueName: string) {
    return this.queueManagement.purgeQueue(queueName);
  }

  @Post(':name/requeue')
  async requeueMessages(
    @Param('name') queueName: string,
    @Body() data: { messageIds?: string[]; fromDlq?: boolean },
  ) {
    return this.queueManagement.requeueMessages(
      queueName,
      data.messageIds,
      data.fromDlq,
    );
  }

  @Get(':name/dlq')
  async getDlqMessages(
    @Param('name') queueName: string,
    @Query('limit') limit: number = 10,
  ) {
    return this.queueManagement.getDlqMessages(queueName, limit);
  }

  @Get(':name/stats')
  async getQueueStats(@Param('name') queueName: string) {
    return this.queueManagement.getQueueStats(queueName);
  }
}

