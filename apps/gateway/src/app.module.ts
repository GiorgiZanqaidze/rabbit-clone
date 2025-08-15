import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PublishController } from './controllers/publish.controller';
import { InternalController } from './controllers/internal.controller';
import { ConsumeGateway } from './gateways/consume.gateway';
import { BrokerCoreModule } from './modules/broker-core.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    BrokerCoreModule,
  ],
  controllers: [PublishController, InternalController],
  providers: [ConsumeGateway],
})
export class AppModule {}
