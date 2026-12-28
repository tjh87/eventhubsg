import { createNonce, nonceHeader, protectResponse } from "./lib/security-headers";
import { errorLabel } from "./lib/lovable-error-reporting";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error("SSR request failed");
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const nonce = createNonce();
    let response: Response;
    try {
      const handler = await getServerEntry();
      // Replace any inbound value before the router reads the request-scoped nonce.
      const headers = new Headers(request.headers);
      headers.set(nonceHeader, nonce);
      const result = await handler.fetch(new Request(request, { headers }), env, ctx);
      response = await normalizeCatastrophicSsrResponse(result);
    } catch (error) {
      console.error("SSR request failed", errorLabel(error));
      response = new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
    // The Lovable editor and local HMR use an embedded development server.
    return import.meta.env.PROD
      ? protectResponse(response, nonce, import.meta.env["VITE_SUPABASE_URL"])
      : response;
  },
};
