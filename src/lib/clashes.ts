import { createContext, useContext } from "react";

export type ClashEvent = { id: string; title: string; start_time: string; end_time: string | null; date_only?: boolean };

/** Events with no published end are assumed to last this long. */
export const DEFAULT_DURATION_MS = 2 * 60 * 60 * 1000;

function span(e: ClashEvent): [number, number] | null {
  if (e.date_only) return null; // no real time → cannot clash truthfully
  const s = Date.parse(e.start_time);
  if (Number.isNaN(s)) return null;
  const end = e.end_time ? Date.parse(e.end_time) : NaN;
  return [s, Number.isNaN(end) || end <= s ? s + DEFAULT_DURATION_MS : end];
}

/** Map of event id → other saved events whose times overlap it (touching ends don't count). */
export function findClashes<T extends ClashEvent>(saved: T[]): Map<string, T[]> {
  const rows = saved.map((e) => ({ e, t: span(e) })).filter((r): r is { e: T; t: [number, number] } => !!r.t);
  rows.sort((a, b) => a.t[0] - b.t[0]);
  const out = new Map<string, T[]>();
  const add = (a: T, b: T) => out.set(a.id, [...(out.get(a.id) ?? []), b]);
  for (let i = 0; i < rows.length; i++)
    for (let j = i + 1; j < rows.length && rows[j]!.t[0] < rows[i]!.t[1]; j++) {
      add(rows[i]!.e, rows[j]!.e);
      add(rows[j]!.e, rows[i]!.e);
    }
  return out;
}

export const ClashContext = createContext<Map<string, ClashEvent[]>>(new Map());
export const useClashes = (id: string) => useContext(ClashContext).get(id) ?? [];
