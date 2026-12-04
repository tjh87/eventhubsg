import { useHydrated } from "@tanstack/react-router";
import { Timer } from "lucide-react";
import { useNow } from "./Countdown";
import { importCountdown, nextScheduledImport } from "@/lib/import-schedule";

export function ImportCountdown({ source }: { source: string }) {
  const hydrated = useHydrated();
  const now = useNow(30_000);
  const target = nextScheduledImport(source, now);
  if (target === null) return null;
  const time = hydrated ? new Date(target).toLocaleString("en-SG", { timeZone: "Asia/Singapore", dateStyle: "medium", timeStyle: "short" }) : "";
  return <div className="flex min-w-0 flex-wrap items-center gap-1 text-primary" title={`Scheduled ${time} SGT${source === "mice" || !["luma", "eventbrite", "meetup"].includes(source) ? "; may start up to about 30 seconds later" : ""}`}>
    <Timer className="size-3 shrink-0" aria-hidden="true" />
    <span>Next run in <span className="font-semibold tabular-nums">{hydrated ? importCountdown(target, now) : "…"}</span></span>
  </div>;
}