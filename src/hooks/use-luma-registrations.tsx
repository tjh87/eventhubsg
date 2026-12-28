import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import {
  connectMyLumaRegistrations,
  getMyLumaRegistrations,
} from "@/lib/luma-registrations.functions";
import {
  registrationStatusForEvent,
  type LumaLinkedEvent,
  type LumaRegistrationStatus,
} from "@/lib/luma-registrations";

type SignInProvider = "google" | "lovable";
type LumaRegistrationState = {
  authReady: boolean;
  signedIn: boolean;
  userId: string | null;
  state: "loading" | "error" | "connected" | "available" | "denied" | "conflict";
  connecting: boolean;
  count: number;
  statusFor: (event: LumaLinkedEvent) => LumaRegistrationStatus | null;
  signIn: (provider: SignInProvider) => Promise<void>;
  signOut: () => Promise<void>;
  connect: () => void;
  retry: () => void;
};

const LumaRegistrationContext = createContext<LumaRegistrationState | null>(null);
export function LumaRegistrationProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const fetchRegistrations = useServerFn(getMyLumaRegistrations);
  const connectFeed = useServerFn(connectMyLumaRegistrations);
  const [identity, setIdentity] = useState<string | null | undefined>(undefined);
  const current = useRef<string | null | undefined>(undefined);
  const switchUser = useCallback(
    (id: string | null) => {
      if (current.current === id) return;
      current.current = id;
      setIdentity(id);
      // Removing the queries cancels outstanding reads and disposes both kinds
      // of private data. No public feed or map state needs to be reset.
      queryClient.removeQueries({ queryKey: ["my-luma-registrations"] });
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
  const registrations = useQuery({
    queryKey: ["my-luma-registrations", userId],
    queryFn: () => fetchRegistrations(),
    enabled: !!userId,
    gcTime: 0,
    retry: false,
    staleTime: 5 * 60_000,
  });
  const connection = useMutation({
    mutationKey: ["connect-luma", userId],
    mutationFn: (_user: string) => connectFeed(),
    gcTime: 0,
    onSuccess: async (result, user) => {
      if (current.current !== user) return;
      if (result.error) toast.error(result.error);
      else toast.success("Luma registrations synced");
      await queryClient.invalidateQueries({ queryKey: ["my-luma-registrations", user] });
    },
    onError: (_error, user) => {
      if (current.current === user) toast.error("Could not connect the saved Luma feed");
    },
  });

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
  const state = !userId
    ? "denied"
    : registrations.isError
      ? "error"
      : (registrations.data?.state ?? "loading");
  const rows = useMemo(
    () => (state === "connected" ? (registrations.data?.registrations ?? []) : []),
    [state, registrations.data],
  );
  const statusFor = useCallback(
    (event: LumaLinkedEvent) => registrationStatusForEvent(event, rows),
    [rows],
  );
  const value: LumaRegistrationState = {
    authReady: identity !== undefined,
    signedIn: !!userId,
    userId,
    state,
    connecting: connection.isPending,
    count: rows.length,
    statusFor,
    signIn,
    signOut,
    connect: () => {
      if (userId && (state === "available" || state === "connected")) connection.mutate(userId);
    },
    retry: () => void registrations.refetch(),
  };
  return (
    <LumaRegistrationContext.Provider value={value}>{children}</LumaRegistrationContext.Provider>
  );
}

export function useLumaRegistrations(): LumaRegistrationState {
  const value = useContext(LumaRegistrationContext);
  if (!value) throw new Error("useLumaRegistrations must be used inside LumaRegistrationProvider");
  return value;
}
