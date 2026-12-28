import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const url = import.meta.env["VITE_SUPABASE_URL"];
const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];

// Supplying an accessToken callback skips Auth initialization entirely.
// Visitors and public data requests never restore or forward admin credentials.
let client: ReturnType<typeof createClient<Database>> | undefined;
export function catalog() {
  return (client ??= createClient<Database>(url, key, {
    accessToken: async () => null,
    global: {
      fetch(input, init) {
        const headers = new Headers(init?.headers);
        // The Lovable gateway expects the publishable key only in apikey.
        if (key.startsWith("sb_publishable_")) headers.delete("Authorization");
        return fetch(input, { ...init, headers });
      },
    },
  }));
}

export function forgetLegacySession() {
  try {
    const storageKey = `sb-${new URL(url).hostname.split(".")[0]}-auth-token`;
    for (const suffix of ["", "-code-verifier", "-user"]) {
      localStorage.removeItem(storageKey + suffix);
    }
  } catch {
    // Storage-blocked browsers still use the anonymous catalog client.
  }
}
