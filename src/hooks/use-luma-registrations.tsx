import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { connectMyLumaRegistrations, getMyLumaRegistrations } from "@/lib/luma-registrations.functions";
import { registrationStatusForEvent, type LumaLinkedEvent, type LumaRegistrationStatus } from "@/lib/luma-registrations";

type SignInProvider = "google" | "lovable";
type LumaRegistrationState = {
  authReady: boolean;
  signedIn: boolean;
  connected: boolean;
  connecting: boolean;
  count: number;
  statusFor: (event: LumaLinkedEvent) => LumaRegistrationStatus | null;
  signIn: (provider: SignInProvider) => Promise<void>;
  connect: () => void;
  retry: () => void;
};

const LumaRegistrationContext = createContext<LumaRegistrationState | null>(null);

export function LumaRegistrationProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const fetchRegistrations = useServerFn(getMyLumaRegistrations);
  const connectFeed = useServerFn(connectMyLumaRegistrations);
  const session = useQuery({
    queryKey: ["current-auth-user"],
    queryFn: async () => (await supabase.auth.getUser()).data.user?.id ?? null,
  });
  const signedIn = Boolean(session.data);
  const registrations = useQuery({
    queryKey: ["my-luma-registrations"],
    queryFn: () => fetchRegistrations(),
    enabled: signedIn,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: true,
  });
  const connection = useMutation({
    mutationFn: () => connectFeed(),
    onSuccess: async (result) => {
      if (result.error) toast.error(result.error);
      else if (result.connected) toast.success(`Luma connected · ${result.count ?? 0} registrations`);
      await queryClient.invalidateQueries({ queryKey: ["my-luma-registrations"] });
    },
    onError: () => toast.error("Could not connect your Luma feed"),
  });
  const signIn = useCallback(async (provider: SignInProvider) => {
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.pathname === "/admin" ? window.location.origin+"/admin" : window.location.origin,
      ...(provider === "google" ? { extraParams: { prompt: "select_account" } } : {}),
    });
    if (result.error) toast.error("Sign-in did not complete");
  }, []);
  const rows = useMemo(() => registrations.data?.registrations ?? [], [registrations.data]);
  const statusFor = useCallback((event: LumaLinkedEvent) => registrationStatusForEvent(event, rows), [rows]);
  const value: LumaRegistrationState = {
    authReady: !session.isPending,
    signedIn,
    connected: registrations.data?.connected ?? false,
    connecting: connection.isPending,
    count: rows.length,
    statusFor,
    signIn,
    connect: () => connection.mutate(),
    retry: () => void registrations.refetch(),
  };
  return <LumaRegistrationContext.Provider value={value}>{children}</LumaRegistrationContext.Provider>;
}

export function useLumaRegistrations(): LumaRegistrationState {
  const value = useContext(LumaRegistrationContext);
  if (!value) throw new Error("useLumaRegistrations must be used inside LumaRegistrationProvider");
  return value;
}
