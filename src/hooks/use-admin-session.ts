import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { createLovableAuth } from "@lovable.dev/cloud-auth-js";
import { toast } from "sonner";

const idleLimit = 15 * 60_000;

export function useAdminSession() {
  const client = useRef<SupabaseClient | null>(null);
  const cache = useQueryClient();
  const [session, setSession] = useState<Session | null>();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  // Only mounted on /admin. Refreshing or leaving the page ends local access.
  useEffect(() => {
    const current = createClient(
      import.meta.env["VITE_SUPABASE_URL"],
      import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
      {
        auth: {
          storageKey: "eventhub-admin",
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: true,
        },
      },
    );
    client.current = current;
    const { data } = current.auth.onAuthStateChange((_, next) => {
      if (client.current === current) setSession(next);
    });
    return () => {
      client.current = null;
      data.subscription.unsubscribe();
      cache.removeQueries({ queryKey: ["site-admin"] });
      void current.auth.dispose();
    };
  }, [cache]);

  const signOut = useCallback(
    async (reason = "Signed out on this device.") => {
      setSession(null);
      setMessage(reason);
      cache.removeQueries({ queryKey: ["site-admin"] });
      try {
        const result = await client.current?.auth.signOut({ scope: "local" });
        if (result?.error) throw result.error;
      } catch {
        // Drop the entire in-memory client even if remote revocation is unavailable.
        window.location.replace("/admin");
      }
    },
    [cache],
  );

  useEffect(() => {
    if (!session) return;
    let timer: number;
    let deadline = 0;
    const expiry = session.expires_at ? session.expires_at * 1000 : Date.now() + 3600_000;
    const check = () => {
      if (Date.now() >= deadline) void signOut("Session expired. Sign in again to continue.");
    };
    const activity = () => {
      if (deadline && Date.now() >= deadline) return check();
      deadline = Math.min(Date.now() + idleLimit, expiry);
      window.clearTimeout(timer);
      timer = window.setTimeout(check, Math.max(0, deadline - Date.now()));
    };
    activity();
    window.addEventListener("pointerdown", activity, true);
    window.addEventListener("keydown", activity, true);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", restore);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", activity, true);
      window.removeEventListener("keydown", activity, true);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", restore);
    };
  }, [session, signOut]);

  const signIn = async () => {
    const current = client.current;
    if (!current || pending) return;
    setPending(true);
    setMessage("");
    try {
      const result = await createLovableAuth().signInWithOAuth("google", {
        redirect_uri: window.location.origin + "/admin",
        extraParams: { prompt: "select_account" },
      });
      if (result.redirected || current !== client.current) return;
      if (result.error || (await current.auth.setSession(result.tokens)).error) {
        throw Error("Sign-in failed");
      }
    } catch {
      toast.error("Sign-in did not complete");
    } finally {
      setPending(false);
    }
  };
  return { session, signIn, signOut, message, pending };
}
