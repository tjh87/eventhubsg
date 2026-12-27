import { parseHttpsUrl } from "./event-urls";

// Exact public identities only. Never search providers for arbitrary organiser names.
export type Host = { name: string; kind: string; site: string; domain?: string };
function company(name: string, kind: string, domain: string): Host {
  return { name, kind, domain, site: "https://" + domain + "/" };
}
const hosts: Host[] = [
  company("n8n", "Workflow automation", "n8n.io"),
  company("GMI Cloud", "Cloud vendor", "gmicloud.ai"),
  company("ClickHouse", "Database vendor", "clickhouse.com"),
  company("Grafana Labs", "Observability software", "grafana.com"),
  company("Supabase", "Cloud vendor", "supabase.com"),
  company("Cloudflare", "Cloud vendor", "cloudflare.com"),
  company("Antler", "Venture capital", "antler.co"),
  company("Vertex Ventures Southeast Asia & India", "Venture capital", "vertexventures.sg"),
  company("National University of Singapore", "University", "nus.edu.sg"),
  company("Nanyang Technological University", "University", "ntu.edu.sg"),
  company("Singapore Management University", "University", "smu.edu.sg"),
  {
    name: "GDG Singapore",
    kind: "Developer community",
    site: "https://gdg.community.dev/gdg-singapore/",
  },
  { name: "Lorong AI", kind: "AI community hub", site: "https://www.lorong.ai/" },
  {
    name: "AWS User Group Singapore",
    kind: "Cloud community",
    site: "https://www.meetup.com/aws-sg/",
  },
  { name: "Agile Singapore", kind: "Developer community", site: "https://www.agilesingapore.org/" },
];
export function hostFor(name: string | null) {
  return hosts.find((h) => h.name.toLowerCase() === name?.trim().toLowerCase());
}

export type Topic = { name: string; pattern: RegExp; docs: string; repo?: string };
const topics: Topic[] = [
  { name: "n8n", pattern: /\bn8n\b/i, docs: "https://docs.n8n.io/" },
  {
    name: "Kubernetes",
    pattern: /\b(kubernetes|k8s)\b/i,
    docs: "https://kubernetes.io/docs/",
    repo: "kubernetes/kubernetes",
  },
  {
    name: "ClickHouse",
    pattern: /\bclickhouse\b/i,
    docs: "https://clickhouse.com/docs",
    repo: "ClickHouse/ClickHouse",
  },
  {
    name: "Apache Kafka",
    pattern: /\bkafka\b/i,
    docs: "https://kafka.apache.org/documentation/",
    repo: "apache/kafka",
  },
  {
    name: "Grafana",
    pattern: /\bgrafana\b/i,
    docs: "https://grafana.com/docs/grafana/latest/",
    repo: "grafana/grafana",
  },
  { name: "AWS", pattern: /\b(aws|amazon web services)\b/i, docs: "https://docs.aws.amazon.com/" },
  {
    name: "Google Cloud",
    pattern: /\b(google cloud|gcp)\b/i,
    docs: "https://cloud.google.com/docs",
  },
  { name: "Azure", pattern: /\bazure\b/i, docs: "https://learn.microsoft.com/en-us/azure/" },
  { name: "Docker", pattern: /\bdocker\b/i, docs: "https://docs.docker.com/" },
  { name: "Python", pattern: /\bpython\b/i, docs: "https://docs.python.org/3/" },
  {
    name: "React",
    pattern: /\bReact(?:\.?js)?\b/,
    docs: "https://react.dev/learn",
    repo: "facebook/react",
  },
  {
    name: "Next.js",
    pattern: /\bnext\.?js\b/i,
    docs: "https://nextjs.org/docs",
    repo: "vercel/next.js",
  },
  {
    name: "TypeScript",
    pattern: /\btypescript\b/i,
    docs: "https://www.typescriptlang.org/docs/",
    repo: "microsoft/TypeScript",
  },
  { name: "Node.js", pattern: /\bnode\.?js\b/i, docs: "https://nodejs.org/api/" },
  {
    name: "Supabase",
    pattern: /\bsupabase\b/i,
    docs: "https://supabase.com/docs",
    repo: "supabase/supabase",
  },
  { name: "PostgreSQL", pattern: /\bpostgres(?:ql)?\b/i, docs: "https://www.postgresql.org/docs/" },
  {
    name: "OpenAI API",
    pattern: /\bopenai (api|sdk|agents)\b/i,
    docs: "https://developers.openai.com/api/docs/",
  },
  {
    name: "Model Context Protocol",
    pattern: /\b(model context protocol|MCP servers?)\b/i,
    docs: "https://modelcontextprotocol.io/docs/",
  },
  { name: "Cloudflare", pattern: /\bcloudflare\b/i, docs: "https://developers.cloudflare.com/" },
];
export type ContextEvent = {
  title: string;
  tags: string[];
  host_name: string | null;
  description: string | null;
};
export function topicsFor(event: ContextEvent) {
  const headline = event.title + " " + (event.tags ?? []).join(" ");
  const body = event.description?.slice(0, 1200) ?? "";
  return [
    ...topics.filter((t) => t.pattern.test(headline)),
    ...topics.filter((t) => !t.pattern.test(headline) && t.pattern.test(body)),
  ].slice(0, 2);
}

export function verifiedLink(t: Topic, input: unknown) {
  const u = parseHttpsUrl(input);
  if (!u || u.search || u.hash || /%2f|%5c/i.test(u.pathname)) return;
  if (t.repo) {
    const prefix = "/" + t.repo + "/releases/tag/";
    if (
      u.hostname === "github.com" &&
      u.pathname.toLowerCase().startsWith(prefix.toLowerCase()) &&
      /^[\w.+-]{1,90}$/.test(u.pathname.slice(prefix.length))
    )
      return u.href;
  } else {
    const base = new URL(t.docs);
    if (
      u.origin === base.origin &&
      (u.pathname === base.pathname || u.pathname.startsWith(base.pathname.replace(/\/?$/, "/")))
    )
      return u.href;
  }
  return;
}
