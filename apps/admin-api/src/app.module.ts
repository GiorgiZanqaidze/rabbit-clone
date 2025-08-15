import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Exchange,
  Queue,
  Binding,
  Message,
  QueueMessage,
  Consumer,
} from '@app/shared';
import { AdminController } from './controllers/admin.controller';
import { MetricsController } from './controllers/metrics.controller';
import { QueueManagementController } from './controllers/queue-management.controller';
import { AdminService } from './services/admin.service';
import { MetricsService } from './services/metrics.service';
import { QueueManagementService } from './services/queue-management.service';
import { RedisService } from './services/redis.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get('DB_HOST', 'localhost'),
        port: configService.get('DB_PORT', 5432),
        username: configService.get('DB_USERNAME', 'postgres'),
        password: configService.get('DB_PASSWORD', 'password'),
        database: configService.get('DB_DATABASE', 'rabbit_clone'),
        entities: [Exchange, Queue, Binding, Message, QueueMessage, Consumer],
        synchronize: configService.get('NODE_ENV') !== 'production',
        logging: false,
      }),
      inject: [ConfigService],
    }),
    TypeOrmModule.forFeature([
      Exchange,
      Queue,
      Binding,
      Message,
      QueueMessage,
      Consumer,
    ]),
  ],
  controllers: [AdminController, MetricsController, QueueManagementController],
  providers: [
    AdminService,
    MetricsService,
    QueueManagementService,
    RedisService,
  ],
})
export class AppModule {}

