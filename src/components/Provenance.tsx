import {useFeatures} from "@/lib/features.functions";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, BookOpenCheck } from "lucide-react";
import { MICE_SOURCES } from "@/lib/mice";
import { getVerification } from "@/lib/provenance.functions";
import { ExternalEventLink } from "./ExternalEventLink";

type Listing = {
  id: string;
  source_url: string;
  created_at: string;
  primary_source?: string;
  source_links?: string[];
};
export function Provenance({ event: e }: { event: Listing }) {
  const enabled=useFeatures().data?.provenance??true;
  const id = e.id.replace(/^mice:/, "");
  const platform = e.primary_source ?? "mice";
  const sources =
    platform === "mice"
      ? [
          ...MICE_SOURCES.filter((s) => e.source_links?.includes(s.url))
            .map((s) => s.id)
            .slice(0, 4),
          "radar",
        ]
      : [platform];
  const { data } = useQuery({
    queryKey: ["verification", id, sources],
    queryFn: () => getVerification({ data: { id, sources } }),
    staleTime: 300000,
    enabled, retry: false,
  });
  if(!enabled)return null;
  const check = data?.url === e.source_url ? data : null;
  // Before structured discovery shipped, public Luma discovery used the direct API.
  const historical =
    platform === "luma"
      ? Date.parse(e.created_at) < Date.parse("2026-12-27T09:57:18Z")
        ? "Official API"
        : "Luma"
      : "Firecrawl Scrape";
  const date = check?.at ?? e.created_at;
  return (
    <div
      className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] leading-4 text-muted-foreground"
      aria-label="How this listing was sourced"
    >
      <ExternalEventLink
        href={e.source_url}
        title="How this listing was sourced · Open original listing"
        className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-2 py-0.5 font-medium text-primary hover:bg-primary/15"
      >
        <BookOpenCheck className="size-3" />
        {check?.method ?? historical}
        <ArrowUpRight className="size-3" />
      </ExternalEventLink>
      <time dateTime={date}>
        {check ? "Last verified" : "Imported"}{" "}
        {new Date(date).toLocaleString("en-SG", {
          timeZone: "Asia/Singapore",
          dateStyle: "medium",
          timeStyle: "short",
        })}{" "}
        SGT
      </time>
    </div>
  );
}
