import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Switch } from "./ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import {
  accounts,
  creditLabels,
  defaults,
  directories,
  policySchema,
  tier,
  type Policy,
} from "@/lib/credit-policy";
import { readCredits, saveCredits } from "@/lib/credits.functions";

type Data = Awaited<ReturnType<typeof readCredits>>;
const fmt = (n: number) => n.toLocaleString("en-SG", { maximumFractionDigits: 2 });
function perEvent(credits: number, events: number) {
  return events ? fmt(credits / events) : "—";
}
const percent = (n: number, d: number) => (d ? Math.round((n * 100) / d) + "%" : "—");

export function CreditPanel({
  headers,
  user,
}: {
  headers: () => { Authorization: string };
  user: string;
}) {
  const client = useQueryClient();
  const key = ["admin-credits", user];
  const query = useQuery({
    queryKey: key,
    queryFn: () => readCredits({ headers: headers() }),
    gcTime: 0,
    retry: false,
    refetchInterval: 120000,
  });
  const save = useMutation({
    mutationFn: (data: Policy) => saveCredits({ data, headers: headers() }),
    onSuccess: (result) => client.setQueryData(key, result),
    gcTime: 0,
  });
  const [draft, setDraft] = useState<Policy | null>(null);
  const data = query.data;
  const [tab, setTab] = useState("usage");
  return (
    <section aria-labelledby="credits-heading" className="space-y-4 border-t pt-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h2 id="credits-heading" className="text-xl font-semibold">
            Firecrawl &amp; Alexandria
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Event Hub SG · Singapore calendar month
          </p>
        </div>
        <Button
          type="button"
          size="icon"
          variant="outline"
          aria-label="Refresh usage"
          disabled={query.isFetching || save.isPending}
          onClick={() => void query.refetch()}
        >
          <RefreshCw className={query.isFetching ? "size-4 animate-spin" : "size-4"} />
        </Button>
      </header>
      {query.isError && <p role="alert">Couldn’t refresh usage. Retry with the refresh button.</p>}
      {!data ? (
        query.isPending && <p>Loading credits…</p>
      ) : (
        <>
          <Totals data={data} />
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="usage">Usage</TabsTrigger>
              <TabsTrigger value="coverage">Coverage</TabsTrigger>
              <TabsTrigger value="budgets">Budgets{draft ? " •" : ""}</TabsTrigger>
            </TabsList>
            <TabsContent value="usage">
              <Usage data={data} />
            </TabsContent>
            <TabsContent value="coverage">
              <Coverage data={data} />
            </TabsContent>
            <TabsContent value="budgets">
              <form
                className="space-y-4 pt-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (draft && policySchema.safeParse(draft).success)
                    save.mutate(draft, { onSuccess: () => setDraft(null) });
                }}
              >
                <fieldset disabled={save.isPending} className="min-w-0 space-y-5">
                  <Editor
                    value={draft ?? data.policy}
                    change={(v) => {
                      save.reset();
                      setDraft(v);
                    }}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      disabled={!draft || !policySchema.safeParse(draft).success}
                      type="submit"
                    >
                      {save.isPending ? "Saving…" : "Save budget"}
                    </Button>
                    <Button
                      variant="outline"
                      type="button"
                      onClick={() => {
                        setDraft(null);
                        save.reset();
                      }}
                      disabled={!draft}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={() => {
                        save.reset();
                        setDraft(defaults);
                      }}
                    >
                      Use defaults
                    </Button>
                  </div>
                </fieldset>
                <p role="status" className="text-sm">
                  {save.isError
                    ? "Couldn’t verify the save. Refresh before retrying."
                    : save.isSuccess
                      ? "Budget saved. Changes apply at the next import."
                      : draft
                        ? "Unsaved changes"
                        : ""}
                </p>
              </form>
            </TabsContent>
          </Tabs>
        </>
      )}
    </section>
  );
}

function Totals({ data: { usage: u, policy: p } }: { data: Data }) {
  const threshold = tier(u.month, p.monthly);
  const active = p.conserve && u.month >= Math.min(p.monthly * 0.9, p.monthly - p.reserve);
  const alerts = u.accounts.filter((row) => tier(row.credits, p.limits[row.key]));
  return (
    <div className="space-y-4 rounded-xl border bg-card p-4 tabular-nums sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-1 text-sm">
        <span>
          <strong className="text-2xl">{fmt(u.month)}</strong> / {fmt(p.monthly)} credits
        </span>
        <span className="text-muted-foreground">
          {u.today.slice(0, 7)} · {percent(u.month, p.monthly)}
        </span>
      </div>
      <div
        className="relative h-2 overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-label="Monthly budget used"
        aria-valuenow={Math.min(p.monthly, u.month)}
        aria-valuemax={p.monthly}
        aria-valuemin={0}
      >
        <div
          className={
            threshold >= 90
              ? "h-full bg-destructive"
              : threshold >= 75
                ? "h-full bg-warn"
                : "h-full bg-primary"
          }
          style={{ width: Math.min(100, (u.month / p.monthly) * 100) + "%" }}
        />
        {[50, 75, 90].map((t) => (
          <span
            key={t}
            className="absolute inset-y-0 w-0.5 bg-background"
            style={{ left: t + "%" }}
          />
        ))}
      </div>
      <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        {[
          ["Today", fmt(u.todayTotal)],
          ["Unique events", fmt(u.unique)],
          ["Credits / event", perEvent(u.month, u.unique)],
          ["Cache hits", percent(u.hits, u.lookups)],
        ].map(([title, value]) => (
          <div key={title}>
            <dt className="text-muted-foreground">{title}</dt>
            <dd className="mt-1 font-mono text-base">{value}</dd>
          </div>
        ))}
      </dl>
      {p.alerts && (threshold > 0 || alerts.length > 0) && (
        <div
          role="alert"
          className="flex gap-2 rounded-lg border border-warn/50 bg-warn/10 p-3 text-xs leading-5"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <div>
            {threshold > 0 && <p>Monthly usage has reached the {threshold}% alert.</p>}
            {alerts.map((r) => (
              <div key={r.key}>
                {creditLabels[r.key]} ·{" "}
                {p.limits[r.key] ? tier(r.credits, p.limits[r.key]) + "% alert" : "over target"}
              </div>
            ))}
          </div>
        </div>
      )}
      <p className="text-xs leading-5 text-muted-foreground">
        {active ? "Optional paid lookups paused. " : ""}
        {u.deferred} optional lookups deferred this month. {fmt(u.month - u.estimated)} credits
        reported by providers and {fmt(u.estimated)} estimated. Discovery stays on.
      </p>
    </div>
  );
}

function Usage({ data: { usage: u, policy: p, monitors } }: { data: Data }) {
  return (
    <div className="space-y-4 pt-3 text-xs">
      <table className="w-full text-right tabular-nums">
        <caption className="sr-only">Credits by source</caption>
        <thead className="text-muted-foreground">
          <tr>
            <th className="text-left">Source</th>
            <th>Today</th>
            <th>Month</th>
            <th>Target</th>
            <th>Per event</th>
          </tr>
        </thead>
        <tbody>
          {u.accounts.map((r) => (
            <tr key={r.key} className="border-b">
              <th className="py-3 pr-1 text-left font-medium">{creditLabels[r.key]}</th>
              <td>{fmt(r.today)}</td>
              <td>{fmt(r.credits)}</td>
              <td>{fmt(p.limits[r.key])}</td>
              <td>{perEvent(r.credits, r.unique)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="leading-5 text-muted-foreground">
        Includes imports tracked since activation. Estimates use request prices when a receipt is
        missing. Counts use distinct saved event IDs across tracked runs. Monitor and enrichment
        costs appear in the overall rate.
      </p>
      <div className="space-y-1 text-muted-foreground">
        {(["venues", "radar"] as const).map((k) => (
          <p key={k}>
            {creditLabels[k]} · {monitors[k] ? "checked " + monitors[k] : "awaiting first sync"}
          </p>
        ))}
      </div>
      <details>
        <summary className="cursor-pointer font-semibold">Daily history · {u.today}</summary>
        {!u.days.length ? (
          <p className="py-3">The first scheduled import will start this report.</p>
        ) : (
          <table className="mt-3 w-full text-right tabular-nums">
            <thead>
              <tr>
                <th className="text-left">Date</th>
                <th>Credits</th>
                <th>Estimated portion</th>
                <th>Events</th>
              </tr>
            </thead>
            <tbody>
              {u.days.map((d) => (
                <tr key={d.date} className="border-b">
                  <td className="py-2 text-left">{d.date}</td>
                  <td>{fmt(d.credits)}</td>
                  <td>{fmt(d.estimated)}</td>
                  <td>{d.unique}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </details>
    </div>
  );
}

function Coverage({ data: { usage: u, policy: p } }: { data: Data }) {
  return (
    <div className="space-y-3 pt-3 text-sm">
      <p>
        {p.economy ? "Economy mode on" : "Standard mode"} · {u.local} direct reads · {u.audits}{" "}
        comparisons · {u.fallback} rechecks
      </p>
      <p className="text-xs leading-5 text-muted-foreground">
        Every directory needs seven separate days of complete matches. New or uncertain data gets a
        protected scrape. Coverage compares event links and times with the last seven paid samples.
      </p>
      <ul className="divide-y rounded-xl border bg-card px-4">
        {u.coverage.map((r) => (
          <li key={r.key} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div>
              <div className="font-medium">{directories[r.key]}</div>
              <p className="mt-1 text-xs text-muted-foreground">
                {r.last ?? "Awaiting comparison"}
                {r.found > 0
                  ? " · " + r.matched + "/" + r.found + " matches · " + percent(r.matched, r.found)
                  : ""}
              </p>
            </div>
            <span className="rounded bg-muted px-2 py-1 text-xs">
              {!p.economy
                ? "Standard"
                : r.days >= 7
                  ? "Eligible"
                  : r.last && !r.days
                    ? "Paid fallback"
                    : r.days + "/7 days"}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        {u.hits} of {u.lookups} cache checks reused a result. Checks include prior classifications
        and confirmed misses.
      </p>
    </div>
  );
}

const controls = [
  [
    "economy",
    "Economy mode",
    "Check public data first and reuse verified results. Turn off to use the standard paid directories.",
  ],
  [
    "conserve",
    "Automatic conservation",
    "Defer optional paid searches and enrichment before they exceed their targets, touch the reserve or pass 90% of the monthly budget.",
  ],
  ["alerts", "Budget alerts", "Show alerts here at 50%, 75% and 90% of each target."],
] as const;
function Editor({ value: v, change }: { value: Policy; change: (v: Policy) => void }) {
  const input = (label: string, n: number, update: (n: number) => void, min = 0) => (
    <label className="flex flex-col justify-end gap-2 text-xs">
      {label}
      <Input
        type="number"
        min={min}
        max={1000000}
        step={1}
        required
        value={Number.isNaN(n) ? "" : n}
        onChange={(e) => update(e.currentTarget.valueAsNumber)}
      />
    </label>
  );
  const allocation = accounts.reduce((sum, k) => sum + v.limits[k], v.reserve);
  return (
    <>
      <div className="divide-y">
        {controls.map(([key, label, help]) => (
          <div className="flex items-center justify-between gap-4 py-3" key={key}>
            <div>
              <label className="text-sm font-semibold" htmlFor={"credit-" + key}>
                {label}
              </label>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{help}</p>
            </div>
            <Switch
              id={"credit-" + key}
              checked={v[key]}
              onCheckedChange={(on) => change({ ...v, [key]: on })}
            />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4">
        {input("Monthly credits", v.monthly, (monthly) => change({ ...v, monthly }), 1)}
        {input("Emergency reserve", v.reserve, (reserve) => change({ ...v, reserve }))}
        {accounts.map((k) => (
          <div key={k} className="grid">
            {input(creditLabels[k], v.limits[k], (n) =>
              change({ ...v, limits: { ...v.limits, [k]: n } }),
            )}
          </div>
        ))}
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        {v.reserve > v.monthly
          ? "Reserve cannot exceed the monthly budget."
          : Number.isFinite(allocation)
            ? fmt(allocation) +
              " credits allocated including reserve. " +
              (allocation > v.monthly ? "Allocation exceeds budget. " : "")
            : "Fill in all amounts. "}
        Targets warn about essential discovery costs. They never stop event imports or change
        external monitor schedules.
      </p>
    </>
  );
}
