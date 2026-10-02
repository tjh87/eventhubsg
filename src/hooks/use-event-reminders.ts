import { useEffect, useRef } from "react";
import { toast } from "sonner";
import type { EventRow } from "@/lib/events";

const SENT_KEY = "highsignal-reminders-sent";
const STAGES = [
  { id: "1d", before: 24 * 3600_000, label: (t: string) => `Tomorrow: ${t}` },
  { id: "2h", before: 2 * 3600_000, label: (t: string) => `Starting in 2 hours: ${t}` },
  { id: "15m", before: 15 * 60_000, label: (t: string) => `Starting soon: ${t}` },
] as const;

function loadSent(): Record<string, true> {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(SENT_KEY) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, true>) : {};
  } catch {
    return {};
  }
}

/** Reminds about signed-up events (confirmed or Luma-registered) before they start and once they've ended. */
export function useEventReminders(events: EventRow[], isMine: (e: EventRow) => boolean, onOpen: (id: string) => void) {
  const ref = useRef({ events, isMine, onOpen });
  ref.current = { events, isMine, onOpen };

  useEffect(() => {
    const check = () => {
      const { events, isMine, onOpen } = ref.current;
      const sent = loadSent();
      const now = Date.now();
      let changed = false;
      const notify = (key: string, title: string, e: EventRow, body: string) => {
        sent[key] = true;
        changed = true;
        toast(title, { description: body, duration: 15000, action: { label: "View", onClick: () => onOpen(e.id) } });
        if (window.localStorage.getItem("highsignal-alerts") === "on" && "Notification" in window && Notification.permission === "granted") {
          const n = new Notification(title, { body, tag: key });
          n.onclick = () => { window.focus(); onOpen(e.id); };
        }
      };
      for (const e of events) {
        if (!isMine(e)) continue;
        const start = new Date(e.start_time).getTime();
        const end = e.end_time ? new Date(e.end_time).getTime() : start + 2 * 3600_000;
        const where = e.venue_name ?? "Venue TBA";
        const time = new Date(e.start_time).toLocaleString("en-SG", { timeZone: "Asia/Singapore", weekday: "short", hour: "numeric", minute: "2-digit" });
        if (now >= end) {
          const key = `${e.id}:ended`;
          // Only remind for events that ended within the last 2 days.
          if (!sent[key] && now - end < 2 * 86400_000) notify(key, `Event has ended: ${e.title}`, e, "Hope it was worth it — it's now in your past events.");
          continue;
        }
        if (now >= start) continue;
        // Most urgent stage that applies; mark earlier stages as sent to avoid a burst.
        const due = STAGES.filter((s) => start - now <= s.before);
        const stage = due[due.length - 1];
        if (!stage) continue;
        const key = `${e.id}:${stage.id}`;
        if (sent[key]) continue;
        for (const s of due) sent[`${e.id}:${s.id}`] = true;
        notify(key, stage.label(e.title), e, `${time} · ${where}`);
      }
      if (changed) window.localStorage.setItem(SENT_KEY, JSON.stringify(sent));
    };
    check();
    const t = window.setInterval(check, 60_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    // Re-check promptly when events or sign-ups change.
    window.dispatchEvent(new Event("highsignal-reminder-check"));
  }, [events]);
}
