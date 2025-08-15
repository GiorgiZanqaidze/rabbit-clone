export enum ExchangeType {
  DIRECT = 'direct',
  TOPIC = 'topic',
  FANOUT = 'fanout',
}

export enum MessageState {
  ENQUEUED = 'enqueued',
  IN_FLIGHT = 'in_flight',
  ACKED = 'acked',
  DEAD = 'dead',
}

export interface PublishMessage {
  exchange: string;
  routingKey: string;
  payload: any;
  headers?: Record<string, any>;
  messageId?: string;
  dedupKey?: string;
  ttlMs?: number;
  delayMs?: number;
}

export interface ConsumeMessage {
  deliveryTag: string;
  payload: any;
  headers?: Record<string, any>;
  routingKey: string;
  exchange: string;
}

export interface QueueConfig {
  name: string;
  durable?: boolean;
  exclusive?: boolean;
  autoDelete?: boolean;
  maxLength?: number;
  maxBytes?: number;
  dlqName?: string;
}

export interface ExchangeConfig {
  name: string;
  type: ExchangeType;
  durable?: boolean;
}

export interface BindingConfig {
  exchangeName: string;
  queueName: string;
  routingKey: string;
}

