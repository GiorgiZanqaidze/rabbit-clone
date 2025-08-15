import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(new ValidationPipe());

  app.enableCors({
    origin: process.env.CORS_ORIGIN || '*',
    credentials: true,
  });

  await app.listen(process.env.BROKER_CORE_PORT ?? 3002);
  console.log(
    `Broker Core service running on port ${process.env.BROKER_CORE_PORT ?? 3002}`,
  );
}
bootstrap();

