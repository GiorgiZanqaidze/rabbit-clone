export const REDIS_KEYS = {
  QUEUE_READY: (queueId: string) => `queue:${queueId}:ready`,
  QUEUE_INFLIGHT: (queueId: string) => `queue:${queueId}:inflight`,
  RATE_LIMITER: (key: string) => `rate:${key}`,
  DEDUP: (dedupKey: string) => `dedup:${dedupKey}`,
} as const;

export const DEFAULT_CONFIG = {
  MAX_RETRY_ATTEMPTS: 3,
  DEFAULT_TTL_MS: 24 * 60 * 60 * 1000, // 24 hours
  DEFAULT_PREFETCH: 1,
  HEARTBEAT_INTERVAL_MS: 30000, // 30 seconds
  DELIVERY_POLL_INTERVAL_MS: 1000, // 1 second
} as const;

