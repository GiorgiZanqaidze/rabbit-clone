import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BrokerCoreService } from '../services/broker-core.service';
import { ConsumeService } from '../services/consume.service';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET', 'default-secret'),
        signOptions: { expiresIn: '24h' },
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [BrokerCoreService, ConsumeService],
  exports: [BrokerCoreService, ConsumeService, JwtModule],
})
export class BrokerCoreModule {}

