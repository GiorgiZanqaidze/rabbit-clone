import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import {
  Exchange,
  Queue,
  Binding,
  Message,
  QueueMessage,
  Consumer,
} from '@app/shared';
import { PublishController } from './controllers/publish.controller';
import { ExchangeController } from './controllers/exchange.controller';
import { QueueController } from './controllers/queue.controller';
import { BindingController } from './controllers/binding.controller';
import { ConsumerController } from './controllers/consumer.controller';
import { MessageService } from './services/message.service';
import { RoutingService } from './services/routing.service';
import { RedisService } from './services/redis.service';
import { DeduplicationService } from './services/deduplication.service';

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
        logging: configService.get('NODE_ENV') === 'development',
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
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        redis: {
          host: configService.get('REDIS_HOST', 'localhost'),
          port: configService.get('REDIS_PORT', 6379),
          password: configService.get('REDIS_PASSWORD'),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [
    PublishController,
    ExchangeController,
    QueueController,
    BindingController,
    ConsumerController,
  ],
  providers: [
    MessageService,
    RoutingService,
    RedisService,
    DeduplicationService,
  ],
})
export class AppModule {}

