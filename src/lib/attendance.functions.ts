import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getMyAttendance = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("event_attendance")
      .select("event_id")
      .eq("user_id", context.userId);
    if (error) throw error;
    return (data ?? []).map((row) => row.event_id);
  });

export const setMyAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ eventId: z.string().uuid(), confirmed: z.boolean() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    if (data.confirmed) {
      const { error } = await context.supabase.from("event_attendance").upsert(
        { user_id: context.userId, event_id: data.eventId, status: "confirmed" },
        { onConflict: "user_id,event_id" },
      );
      if (error) throw error;
    } else {
      const { error } = await context.supabase
        .from("event_attendance")
        .delete()
        .eq("user_id", context.userId)
        .eq("event_id", data.eventId);
      if (error) throw error;
    }
    return { eventId: data.eventId, confirmed: data.confirmed };
  });

export const getMyCalendarToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const existing = await context.supabase
      .from("calendar_feed_tokens")
      .select("token")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (existing.error) throw existing.error;
    if (existing.data) return existing.data.token;

    const created = await context.supabase
      .from("calendar_feed_tokens")
      .insert({ user_id: context.userId })
      .select("token")
      .single();
    if (created.error) {
      const retry = await context.supabase
        .from("calendar_feed_tokens")
        .select("token")
        .eq("user_id", context.userId)
        .single();
      if (retry.error) throw retry.error;
      return retry.data.token;
    }
    return created.data.token;
  });