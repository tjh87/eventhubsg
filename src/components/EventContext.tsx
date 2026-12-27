import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, BookOpen, Building2, Tag } from "lucide-react";
import { getEventContext } from "@/lib/context.functions";
import { hostFor, topicsFor, verifiedLink, type ContextEvent } from "@/lib/event-context";

const linkStyle =
  "inline-flex items-center gap-1 py-1 text-primary hover:underline underline-offset-4";

export function EventContext({ event }: { event: ContextEvent }) {
  const host = hostFor(event.host_name);
  const topics = topicsFor(event);
  const { data } = useQuery({
    queryKey: ["event-context"],
    queryFn: () => getEventContext(),
    staleTime: 3600000,
    retry: false,
    enabled: !!host?.domain || !!topics.length,
  });
  const profile = host?.domain ? data?.find((row) => row.key === host.domain) : null;
  const company = profile?.company;
  if (!host && !topics.length) return null;
  return (
    <div className="mt-3 space-y-3 text-xs">
      {host && (
        <div className="rounded border border-border bg-card p-3">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Building2 className="size-3.5 text-muted-foreground" />
              {host.kind}
            </span>
            <a className={linkStyle} href={host.site} target="_blank" rel="noreferrer">
              {host.domain ?? "Community page"}
              <ArrowUpRight className="size-3" />
            </a>
          </div>
          {company && (
            <>
              <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-2">
                {company.hq && (
                  <div>
                    <dt className="text-muted-foreground">Headquarters</dt>
                    <dd className="mt-0.5">{company.hq}</dd>
                  </div>
                )}
                {company.size && (
                  <div>
                    <dt className="text-muted-foreground">Employees (est.)</dt>
                    <dd className="mt-0.5">{company.size.toLocaleString("en-SG")}</dd>
                  </div>
                )}
              </dl>
              <p className="mt-2 font-mono text-[10px] text-muted-foreground">
                FullEnrich via Alexandria · {profile.checked}
              </p>
            </>
          )}
        </div>
      )}
      {!!topics.length && (
        <div className="border-t border-border pt-3">
          <h3 className="mb-1 font-mono text-[10px] uppercase text-muted-foreground">
            Developer resources
          </h3>
          {topics.map((t) => {
            const cached = verifiedLink(t, data?.find((row) => row.key === t.name)?.url);
            return (
              <div key={t.name} className="flex flex-wrap items-center gap-x-4">
                <a
                  className={linkStyle}
                  href={!t.repo && cached ? cached : t.docs}
                  target="_blank"
                  rel="noreferrer"
                >
                  <BookOpen className="size-3.5" />
                  {t.name} docs
                  <ArrowUpRight className="size-3" />
                </a>
                {t.repo && cached && (
                  <a className={linkStyle} href={cached} target="_blank" rel="noreferrer">
                    <Tag className="size-3" />
                    Release {cached.split("/").at(-1)}
                    <ArrowUpRight className="size-3" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
