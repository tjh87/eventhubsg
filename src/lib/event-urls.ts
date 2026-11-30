export function parseHttpsUrl(input: unknown): URL | undefined {
  if (typeof input !== "string" || /[\r\n\t\\]/.test(input)) return undefined;
  const value = input.trim();
  if (!/^https:\/\//i.test(value)) return undefined;

  try {
    const url = new URL(value);
    if (url.hostname && !url.username && !url.password && !url.port) return url;
  } catch {
    // Ignore incomplete or malformed listings.
  }
  return undefined;
}

export function externalEventHref(input: unknown): string | undefined {
  return parseHttpsUrl(input)?.href;
}
