import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { FeedEvent as EventRow } from "@/lib/workspace-events";

const SEEN_KEY = "highsignal-seen-events";
const ALERTS_KEY = "highsignal-alerts";

/** Tracks event IDs seen on this device and alerts (toast + browser notification) when new ones arrive. */
export function useNewEventAlerts(events: EventRow[], onOpen: (ids: string[]) => void) {
  const [enabled, setEnabled] = useState(false);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const openRef = useRef(onOpen);
  openRef.current = onOpen;

  useEffect(() => {
    setEnabled(window.localStorage.getItem(ALERTS_KEY) === "on");
  }, []);

  useEffect(() => {
    if (!events.length) return;
    const raw = window.localStorage.getItem(SEEN_KEY);
    const ids = events.map((e) => e.id);
    if (raw === null) {
      window.localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
      return;
    }
    let stored: unknown;
    try {
      stored = JSON.parse(raw);
    } catch {
      stored = [];
    }
    const seen = new Set<string>(
      Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [],
    );
    const fresh = events.filter((e) => !seen.has(e.id));
    if (!fresh.length) return;
    window.localStorage.setItem(
      SEEN_KEY,
      JSON.stringify([...seen, ...fresh.map((e) => e.id)].slice(-2000)),
    );
    setNewIds((cur) => new Set([...cur, ...fresh.map((e) => e.id)]));
    const title =
      fresh.length === 1 ? "New Singapore event" : `${fresh.length} new Singapore events`;
    // No transient in-app pop-up: the permanent "New" header button carries the count badge.
    if (
      window.localStorage.getItem(ALERTS_KEY) === "on" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      const n = new Notification(title, {
        body: fresh
          .slice(0, 3)
          .map((e) => e.title)
          .join("\n"),
        tag: "highsignal-new",
      });
      n.onclick = () => {
        window.focus();
        openRef.current(fresh.map((e) => e.id));
      };
    }
  }, [events]);

  const toggle = async () => {
    if (enabled) {
      window.localStorage.setItem(ALERTS_KEY, "off");
      setEnabled(false);
      toast("Alerts turned off");
      return;
    }
    if (!("Notification" in window)) {
      toast("This browser can't show notifications", {
        description: "You'll still see a pop-up in the app.",
      });
    } else if (Notification.permission !== "granted") {
      const res = await Notification.requestPermission();
      if (res !== "granted") {
        toast("Notifications blocked", {
          description: "Allow notifications for this site in your browser settings.",
        });
        return;
      }
    }
    window.localStorage.setItem(ALERTS_KEY, "on");
    setEnabled(true);
    toast("Alerts on", { description: "You'll be notified when a new Singapore event is added." });
  };

  /** Clears the unseen-new set once the user opens the New & updated page. */
  const acknowledge = () => setNewIds(new Set());

  return { enabled, toggle, newIds, acknowledge };
}
