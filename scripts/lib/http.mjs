/**
 * Promise-based delay helper for polite scraping/API rate limiting.
 */
export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retries an async operation with linear backoff on transient failures.
 */
export async function withRetry(fn, { retries = 4, baseDelayMs = 1500, sleepFn = sleep } = {}) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await sleepFn(baseDelayMs * attempt);
      }
    }
  }
  throw lastErr;
}
