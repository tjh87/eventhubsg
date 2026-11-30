import { parseHttpsUrl } from "./event-urls";

export type Platform = "luma" | "eventbrite" | "meetup";

const HOSTS: Record<Platform, readonly string[]> = {
  luma: ["luma.com", "www.luma.com", "lu.ma", "www.lu.ma"],
  eventbrite: ["eventbrite.com", "www.eventbrite.com", "eventbrite.sg", "www.eventbrite.sg"],
  meetup: ["meetup.com", "www.meetup.com"],
};
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const MAX_REDIRECTS = 3;

export function isProviderPlatform(value: string): value is Platform {
  return Object.hasOwn(HOSTS, value);
}

export function providerEventUrl(input: unknown, platform: Platform): URL | undefined {
  const url = parseHttpsUrl(input);
  return url && HOSTS[platform].includes(url.hostname) ? url : undefined;
}

/** Follow provider redirects only after checking each destination. */
export async function fetchProviderPage(
  input: string,
  platform: Platform,
): Promise<Response | undefined> {
  let url = providerEventUrl(input, platform);
  const signal = AbortSignal.timeout(10_000);
  for (let step = 0; url && step <= MAX_REDIRECTS; step++) {
    const response = await fetch(url, {
      redirect: "manual",
      signal,
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (response.ok) return response;
    await response.body?.cancel();
    const location = response.headers.get("location");
    if (!REDIRECT_STATUSES.has(response.status) || !location) break;
    try {
      url = providerEventUrl(new URL(location, url).href, platform);
    } catch {
      break;
    }
  }
  return undefined;
}

/** Read a bounded prefix without buffering the entire provider response. */
export async function readPageText(response: Response, maxBytes: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let remaining = maxBytes;
  let text = "";
  try {
    while (remaining > 0) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value.subarray(0, remaining);
      text += decoder.decode(chunk, { stream: true });
      remaining -= chunk.byteLength;
    }
    return text + decoder.decode();
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
