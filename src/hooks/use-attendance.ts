import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { getMyAttendance, setMyAttendance } from "@/lib/attendance.functions";

export function useAttendance() {
  const queryClient = useQueryClient();
  const fetchAttendance = useServerFn(getMyAttendance);
  const updateAttendance = useServerFn(setMyAttendance);
  const [signedIn, setSignedIn] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      setSignedIn(Boolean(data.user));
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setSignedIn(Boolean(session?.user));
        void queryClient.invalidateQueries({ queryKey: ["my-attendance"] });
      }
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  const query = useQuery({
    queryKey: ["my-attendance"],
    queryFn: () => fetchAttendance(),
    enabled: signedIn,
  });
  const confirmedIds = new Set(query.data ?? []);
  const mutation = useMutation({
    mutationFn: (input: { eventId: string; confirmed: boolean }) => updateAttendance({ data: input }),
    onMutate: async ({ eventId, confirmed }) => {
      await queryClient.cancelQueries({ queryKey: ["my-attendance"] });
      const previous = queryClient.getQueryData<string[]>(["my-attendance"]) ?? [];
      queryClient.setQueryData<string[]>(["my-attendance"],
        confirmed ? [...new Set([...previous, eventId])] : previous.filter((id) => id !== eventId),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      queryClient.setQueryData(["my-attendance"], context?.previous ?? []);
      toast.error("Could not update your attendance");
    },
    onSuccess: ({ confirmed }) => toast.success(confirmed ? "Added to Confirmed" : "Removed from Confirmed"),
  });

  const signIn = useCallback(async () => {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
      extraParams: { prompt: "select_account" },
    });
    if (result.error) toast.error("Google sign-in did not complete");
  }, []);

  const toggle = useCallback((eventId: string) => {
    if (!signedIn) {
      toast("Sign in with Google to save confirmed events", {
        action: { label: "Sign in", onClick: () => void signIn() },
      });
      return;
    }
    mutation.mutate({ eventId, confirmed: !confirmedIds.has(eventId) });
  }, [confirmedIds, mutation, signIn, signedIn]);

  return { authReady, signedIn, confirmedIds, toggle, signIn, isPending: mutation.isPending };
}