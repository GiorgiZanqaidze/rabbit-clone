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
import { DeliveryService } from './services/delivery.service';
import { RedisService } from './services/redis.service';
import { GatewayClientService } from './services/gateway-client.service';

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
    TypeOrmModule.forFeature([Queue, Message, QueueMessage, Consumer]),
  ],
  providers: [DeliveryService, RedisService, GatewayClientService],
})
export class AppModule {}

