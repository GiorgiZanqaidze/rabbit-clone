export function calculateBackoffDelay(
  attempt: number,
  baseDelayMs: number = 1000,
): number {
  return Math.min(baseDelayMs * Math.pow(2, attempt), 60000); // Max 1 minute
}

export function isTopicMatch(pattern: string, routingKey: string): boolean {
  const patternParts = pattern.split('.');
  const keyParts = routingKey.split('.');

  let patternIndex = 0;
  let keyIndex = 0;

  while (patternIndex < patternParts.length && keyIndex < keyParts.length) {
    const patternPart = patternParts[patternIndex];
    const keyPart = keyParts[keyIndex];

    if (patternPart === '#') {
      if (patternIndex === patternParts.length - 1) {
        return true;
      }
      // Skip to next non-# pattern part
      patternIndex++;
      const nextPattern = patternParts[patternIndex];
      while (keyIndex < keyParts.length && keyParts[keyIndex] !== nextPattern) {
        keyIndex++;
      }
    } else if (patternPart === '*' || patternPart === keyPart) {
      patternIndex++;
      keyIndex++;
    } else {
      return false;
    }
  }

  return patternIndex === patternParts.length && keyIndex === keyParts.length;
}

export function generateDeliveryTag(): string {
  return `dt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

