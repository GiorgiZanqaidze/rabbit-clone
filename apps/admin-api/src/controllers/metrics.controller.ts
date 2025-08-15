import { Controller, Get, Param, Query } from '@nestjs/common';
import { MetricsService } from '../services/metrics.service';

@Controller('v1/metrics')
export class MetricsController {
  constructor(private readonly metricsService: MetricsService) {}

  @Get()
  async getOverallMetrics() {
    return this.metricsService.getOverallMetrics();
  }

  @Get('exchanges/:name')
  async getExchangeMetrics(@Param('name') name: string) {
    return this.metricsService.getExchangeMetrics(name);
  }

  @Get('queues/:name')
  async getQueueMetrics(@Param('name') name: string) {
    return this.metricsService.getQueueMetrics(name);
  }

  @Get('consumers')
  async getConsumerMetrics() {
    return this.metricsService.getConsumerMetrics();
  }

  @Get('prometheus')
  async getPrometheusMetrics() {
    return this.metricsService.getPrometheusMetrics();
  }
}

