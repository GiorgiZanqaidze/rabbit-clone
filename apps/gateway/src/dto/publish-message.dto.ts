import {
  IsString,
  IsOptional,
  IsObject,
  IsNumber,
  IsPositive,
} from 'class-validator';

export class PublishMessageDto {
  @IsString()
  exchange: string;

  @IsString()
  routingKey: string;

  @IsObject()
  payload: any;

  @IsOptional()
  @IsObject()
  headers?: Record<string, any>;

  @IsOptional()
  @IsString()
  messageId?: string;

  @IsOptional()
  @IsString()
  dedupKey?: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  ttlMs?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  delayMs?: number;
}

