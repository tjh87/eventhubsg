import { IMPORT_RETRY_BUDGET_MS } from "./import-budget";

/** Bounded recovery for transient scrape failures; permanent auth/billing errors are not retried. */
export async function retryImport(
  request: (remainingMs: number, attempt: number) => Promise<Response>,
  options: { sleep?: (ms: number) => Promise<void>; now?: () => number } = {},
): Promise<Response> {
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const deadline = now() + IMPORT_RETRY_BUDGET_MS;
  for (let attempt = 0; ; attempt++) {
    let response: Response;
    try {
      response = await request(Math.max(1, deadline - now()), attempt);
    } catch (error) {
      const transient = error instanceof Error && ["TypeError", "TimeoutError", "AbortError"].includes(error.name);
      const delay = 5000 * 2 ** attempt;
      if (!transient || attempt >= 3 || now() + delay >= deadline) throw error;
      await sleep(delay);
      continue;
    }
    const retryable = response.status === 408 || response.status === 429 || [500, 502, 503, 504].includes(response.status);
    const delay = response.status === 429 || response.status === 408 ? 62_000 : 5000 * 2 ** attempt;
    if (!retryable || attempt >= 3 || now() + delay >= deadline) return response;
    await response.body?.cancel();
    await sleep(delay);
  }
}