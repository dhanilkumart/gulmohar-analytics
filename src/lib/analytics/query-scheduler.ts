/**
 * Process-local concurrency limiter for heavy Analytics functions
 * (Tier 1 KPI & Tier 2 Sales Analysis).
 *
 * Limits simultaneous heavy-function executions within this Node.js process
 * (default: maxConcurrent = 2). Note: this bounds top-level heavy functions,
 * not individual nested Prisma queries or external worker processes.
 */

export function createConcurrencyLimiter(maxConcurrent: number) {
  let active = 0;
  const queue: Array<() => void> = [];

  const release = () => {
    active = Math.max(0, active - 1);
    const next = queue.shift();
    if (next) next();
  };

  return async function runLimited<T>(fn: () => Promise<T>): Promise<T> {
    if (active >= maxConcurrent) {
      await new Promise<void>((resolve) => queue.push(resolve));
    }
    active++;
    try {
      return await fn();
    } finally {
      release();
    }
  };
}

const globalForScheduler = globalThis as unknown as {
  __heavyAnalyticsLimiter?: <T>(fn: () => Promise<T>) => Promise<T>;
};

export const scheduleHeavyAnalytics = (globalForScheduler.__heavyAnalyticsLimiter ??=
  createConcurrencyLimiter(2));
