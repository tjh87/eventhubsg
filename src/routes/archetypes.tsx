import { createFileRoute, Link } from "@tanstack/react-router";
import { matchesSearch } from "@/lib/search";
import { useState } from "react";
import { ArrowLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ArchetypesMark } from "@/components/Marks";
import { ARCHETYPES } from "@/lib/archetypes";
import logo from "@/assets/event-hub-sg-mark-transparent.png";

export const Route = createFileRoute("/archetypes")({
  head: () => ({
    meta: [
      { title: "Event Archetypes — Event Hub SG" },
      { name: "description", content: "A field guide to the characters you'll meet at Singapore tech events, from Food Zombies to Pitch-Deck Predators." },
      { property: "og:title", content: "Event Archetypes — Event Hub SG" },
      { property: "og:description", content: "Spot the Swag Goblin, the VC Tourist and 16 more tech-event archetypes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ArchetypesPage,
});

function ArchetypesPage() {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const list = ARCHETYPES.filter((a) => matchesSearch(needle, [a.name, a.sub, a.desc]));
  return (
    <div className="touch-workspace h-dvh overflow-y-auto bg-background text-foreground">
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/95 px-3 py-2 backdrop-blur sm:px-4">
        <Link to="/" aria-label="Event Hub SG — main events" className="flex min-w-0 items-center gap-3 rounded">
          <img src={logo} alt="Event Hub SG" className="h-10 w-12 shrink-0 object-contain" />
          <div>
            <div className="text-sm font-semibold">Event Hub SG</div>
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-muted-foreground">
              <ArchetypesMark className="size-3 text-cat-ai" />Event archetypes / field guide
            </div>
          </div>
        </Link>
        <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:w-auto">
          <label className="relative min-w-0">
            <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an archetype" aria-label="Find an archetype"
              className="h-8 w-full rounded border border-border bg-card pl-7 pr-2 text-xs outline-none focus:border-ring sm:w-44" />
          </label>
          <Button asChild variant="outline" size="sm"><Link to="/"><ArrowLeft />Events</Link></Button>
        </div>
      </header>
      <main className="mx-auto max-w-[1400px] px-3 py-3 sm:px-4">
        <p className="mb-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{list.length} of {ARCHETYPES.length} archetypes</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2">
          {list.map((a) => (
            <figure key={a.name} className="overflow-hidden rounded border border-border bg-card">
              <img src={a.image} alt={a.name} loading="lazy" className="aspect-square w-full object-cover" />
              <figcaption className="p-2.5">
                <h2 className="text-sm font-semibold leading-tight">{ARCHETYPES.indexOf(a) + 1}. {a.name}</h2>
                {a.sub && <div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-cat-ai">{a.sub}</div>}
                <p className="mt-1.5 text-xs leading-snug text-muted-foreground">{a.desc}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </main>
    </div>
  );
}
