/**
 * Creates a bounded, fixed-window in-memory limiter. This is an application-level
 * emergency guard only; production multi-instance deployments need edge/shared limits.
 */
export function createRateLimiter(options = {}) {
  const windowMs = Math.max(1_000, options.windowMs ?? 60_000);
  const maxKeys = Math.max(100, options.maxKeys ?? 5_000);
  const cleanupEvery = Math.max(1, options.cleanupEvery ?? 64);
  const windows = new Map();
  let operations = 0;

  return function allowRequest(key, limit, now = Date.now()) {
    operations += 1;
    const safeKey = String(key || "unattributed-client").slice(0, 96);
    if (operations % cleanupEvery === 0 || windows.size >= maxKeys) {
      for (const [entryKey, value] of windows) {
        if (value.resetAt <= now) windows.delete(entryKey);
      }
    }

    const current = windows.get(safeKey);
    if (!current || current.resetAt <= now) {
      if (!current && windows.size >= maxKeys) {
        const oldestKey = windows.keys().next().value;
        if (oldestKey !== undefined) windows.delete(oldestKey);
      }
      windows.set(safeKey, { count: 1, resetAt: now + windowMs });
      return { allowed: true, remaining: Math.max(limit - 1, 0), retryAfter: 0 };
    }
    if (current.count >= limit) {
      return { allowed: false, remaining: 0, retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1_000)) };
    }
    current.count += 1;
    return { allowed: true, remaining: Math.max(limit - current.count, 0), retryAfter: 0 };
  };
}

export const allowRequest = createRateLimiter();
