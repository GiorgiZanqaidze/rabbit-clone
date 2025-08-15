import { Injectable } from '@nestjs/common';
import { RedisService } from './redis.service';
import { REDIS_KEYS } from '@app/shared';

@Injectable()
export class DeduplicationService {
  private readonly DEDUP_TTL_SECONDS = 24 * 60 * 60; // 24 hours

  constructor(private redisService: RedisService) {}

  async isDuplicate(dedupKey: string): Promise<boolean> {
    const exists = await this.redisService.exists(REDIS_KEYS.DEDUP(dedupKey));
    return exists === 1;
  }

  async markAsDuplicate(dedupKey: string): Promise<void> {
    await this.redisService.set(
      REDIS_KEYS.DEDUP(dedupKey),
      '1',
      this.DEDUP_TTL_SECONDS,
    );
  }
}

