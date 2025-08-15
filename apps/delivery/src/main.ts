import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DeliveryService } from './services/delivery.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const deliveryService = app.get(DeliveryService);

  // Start the delivery loop
  await deliveryService.startDelivery();

  await app.listen(process.env.DELIVERY_PORT ?? 3003);
  console.log(
    `Delivery service running on port ${process.env.DELIVERY_PORT ?? 3003}`,
  );
}
bootstrap();

