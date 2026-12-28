import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";

import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
type SignInProvider = "google" | "lovable";
type AccountState = {
  authReady: boolean;
  signedIn: boolean;
  userId: string | null;
  signIn: (provider: SignInProvider) => Promise<void>;
  signOut: () => Promise<void>;
};

const AccountContext = createContext<AccountState | null>(null);
export function AccountProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [identity, setIdentity] = useState<string | null | undefined>(undefined);
  const current = useRef<string | null | undefined>(undefined);
  const switchUser = useCallback(
    (id: string | null) => {
      if (current.current === id) return;
      current.current = id;
      setIdentity(id);
      queryClient.removeQueries({ queryKey: ["site-admin"] });
    },
    [queryClient],
  );
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      switchUser(session?.user.id ?? null);
    });
    // A frozen tab may have missed sign-out in another tab.
    function restore(event: PageTransitionEvent) {
      if (event.persisted) {
        switchUser(null);
        window.location.reload();
      }
    }
    window.addEventListener("pageshow", restore);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener("pageshow", restore);
    };
  }, [switchUser]);

  const userId = identity ?? null;
  const signOut = useCallback(async () => {
    switchUser(null);
    toast.dismiss();
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      toast.success("Signed out on this device");
    } catch {
      toast.error("Sign-out could not be confirmed. Clear site data before leaving this device.");
    }
  }, [switchUser]);
  const signIn = useCallback(async (provider: SignInProvider) => {
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri:
        window.location.pathname === "/admin"
          ? window.location.origin + "/admin"
          : window.location.origin,
      ...(provider === "google" ? { extraParams: { prompt: "select_account" } } : {}),
    });
    if (result.error) toast.error("Sign-in did not complete");
  }, []);
  const value: AccountState = {
    authReady: identity !== undefined,
    signedIn: !!userId,
    userId,
    signIn,
    signOut,
  };
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountState {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount must be used inside AccountProvider");
  return value;
}
