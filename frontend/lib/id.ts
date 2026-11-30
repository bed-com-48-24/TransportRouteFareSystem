/**
 * Generate a client-safe unique id.
 *
 * `crypto.randomUUID()` is only available in secure browser contexts (HTTPS or
 * localhost). The test deployment is served over plain HTTP, so calling it
 * directly can throw `crypto.randomUUID is not a function`. This helper uses
 * Web Crypto when it exists and falls back to timestamp + random values.
 */
let counter = 0;

export function createId(): string {
  const cryptoApi = globalThis.crypto as { randomUUID?: () => string } | undefined;

  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    try {
      return cryptoApi.randomUUID();
    } catch {
      // Fall through to the portable fallback below.
    }
  }

  counter = (counter + 1) % 0xffff;
  const time = Date.now().toString(36);
  const sequence = counter.toString(36).padStart(3, "0");
  const random = Math.random().toString(36).slice(2, 10);
  return `id-${time}-${sequence}-${random}`;
}
