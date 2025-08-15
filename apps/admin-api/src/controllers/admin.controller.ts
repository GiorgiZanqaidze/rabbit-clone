import { Controller, Get, Post, Delete, Body, Param } from '@nestjs/common';
import { AdminService } from '../services/admin.service';
import { ExchangeConfig, QueueConfig, BindingConfig } from '@app/shared';

@Controller('v1')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // Exchange management
  @Post('exchanges')
  async createExchange(@Body() config: ExchangeConfig) {
    return this.adminService.createExchange(config);
  }

  @Get('exchanges')
  async listExchanges() {
    return this.adminService.listExchanges();
  }

  @Get('exchanges/:name')
  async getExchange(@Param('name') name: string) {
    return this.adminService.getExchange(name);
  }

  @Delete('exchanges/:name')
  async deleteExchange(@Param('name') name: string) {
    return this.adminService.deleteExchange(name);
  }

  // Queue management
  @Post('queues')
  async createQueue(@Body() config: QueueConfig) {
    return this.adminService.createQueue(config);
  }

  @Get('queues')
  async listQueues() {
    return this.adminService.listQueues();
  }

  @Get('queues/:name')
  async getQueue(@Param('name') name: string) {
    return this.adminService.getQueue(name);
  }

  @Delete('queues/:name')
  async deleteQueue(@Param('name') name: string) {
    return this.adminService.deleteQueue(name);
  }

  // Binding management
  @Post('bindings')
  async createBinding(@Body() config: BindingConfig) {
    return this.adminService.createBinding(config);
  }

  @Get('bindings')
  async listBindings() {
    return this.adminService.listBindings();
  }

  @Delete('bindings/:id')
  async deleteBinding(@Param('id') id: string) {
    return this.adminService.deleteBinding(id);
  }
}

