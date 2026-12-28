export const nonceHeader = "x-eventhub-render-nonce";

export function createNonce() {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
}

export function protectResponse(response: Response, nonce: string, catalog: string) {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (!headers.has("Referrer-Policy"))
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "base-uri 'none'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "frame-src 'none'",
      "form-action 'self'",
      // Lovable injects a fixed badge dismiss handler after the app has rendered.
      `script-src 'self' 'nonce-${nonce}' 'sha256-rMtRCeJ4Yk5jpztC+/jaFtDclFbMT/8S0iypUz9686Q='`,
      "script-src-attr 'none'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https:",
      `connect-src 'self' ${new URL(catalog).origin}`,
    ].join("; "),
  );
  if (headers.get("content-type")?.includes("text/html")) {
    headers.set("Cache-Control", "private, no-store");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
