import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";
import { createLovableAiGatewayRunIdFetch } from "./ai/run-id.server";

export type RawEvent = {
  title: string;
  description?: string | undefined;
  start_time: string;
  end_time?: string | undefined;
  location?: string | undefined;
  address?: string | undefined;
  city: string;
  source_platform: "luma" | "eventbrite" | "meetup";
  source_url: string;
  image_url?: string | undefined;
  price_tier?: string | undefined;
  tickets_sold?: number | undefined;
  tickets_remaining?: number | undefined;
  is_approval_required?: boolean | undefined;
  rsvp_count?: number | undefined;
  host_name?: string | undefined;
  host_followers?: number | undefined;
  host_event_count?: number | undefined;
};

export type Classified = {
  index: number;
  category: "AI" | "Tech" | "Finance" | "Irrelevant";
  confidence: number;
  normalized_title: string;
  normalized_venue: string;
  summary: string;
  why_go: string[];
  tags: string[];
};

export class GatewayError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const RULES = `Classify each event into one of: "AI", "Tech", "Finance", "Irrelevant".
- AI: machine learning, LLMs, robotics, data science, AI founders/engineers.
- Tech: software engineering, devops, product design, cybersecurity, hardware.
- Finance: fintech, venture capital, angel investing, trading, crypto/web3.
- Irrelevant: non-technical mixers, real estate, life coaching, generic marketing, sales webinars.
For each event return: index, category, confidence (0-1), normalized_title (clean, no sponsor prefixes like "[YC]" or "TechWeek:"), normalized_venue, summary (one sentence, max 25 words), why_go (exactly 3 short concrete takeaways, max 10 words each), tags (2-4 lowercase keywords).
Respond with ONLY a JSON array, no prose.`;

export async function classifyBatch(events: RawEvent[]): Promise<Classified[]> {
  if (!events.length) return [];
  const apiKey = process.env['LOVABLE_API_KEY'];
  if (!apiKey) throw new GatewayError(401, "AI is not configured");
  const runIdFetch = createLovableAiGatewayRunIdFetch();
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });
  const payload = events.map((e, index) => ({
    index,
    title: e.title,
    description: (e.description ?? "").slice(0, 1200),
    host: e.host_name,
    venue: e.location,
  }));
  let streamError: unknown;
  const result = streamText({
    model: provider.responses("openai/gpt-6-astra"),
    system: RULES,
    prompt: JSON.stringify(payload),
    onError: ({ error }) => {
      streamError = error;
    },
    providerOptions: {
      openai: {
        forceReasoning: true,
        reasoningEffort: "low",
        reasoningSummary: "auto",
        store: false,
        include: ["reasoning.encrypted_content"],
      },
    },
  });
  const text = await result.text;
  if (streamError) {
    const status = (streamError as { statusCode?: number }).statusCode ?? 500;
    throw new GatewayError(status, (streamError as Error).message ?? "AI request failed");
  }
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) return [];
  try {
    const parsed = JSON.parse(match[0]) as Classified[];
    return parsed
      .filter((c) => typeof c.index === "number" && c.index < events.length)
      .map((c) => ({
        ...c,
        why_go: (c.why_go ?? []).slice(0, 3),
        tags: (c.tags ?? []).slice(0, 4),
        confidence: Math.max(0, Math.min(1, Number(c.confidence) || 0)),
      }));
  } catch {
    return [];
  }
}
