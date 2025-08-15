export interface IBrokerCore {
  publish(message: any): Promise<void>;
  createExchange(config: any): Promise<void>;
  createQueue(config: any): Promise<void>;
  createBinding(config: any): Promise<void>;
}

export interface IDeliveryService {
  startDelivery(): Promise<void>;
  stopDelivery(): Promise<void>;
}

export interface IMessageRouter {
  route(exchangeName: string, routingKey: string): Promise<string[]>;
}

