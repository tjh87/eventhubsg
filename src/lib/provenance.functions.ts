import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MICE_SOURCES } from "./mice";

const valid = new Set<string>([
  "luma",
  "eventbrite",
  "meetup",
  "radar",
  ...MICE_SOURCES.map((s) => s.id),
]);
export const getVerification = createServerFn({ method: "GET" })
  .validator(
    z.object({
      id: z.string().uuid(),
      sources: z
        .array(z.string().refine((s) => valid.has(s)))
        .min(1)
        .max(5),
    }),
  )
  .handler(async ({ data }) => {
    const { latestCheck } = await import("./provenance.server");
    return latestCheck(data.id, [...new Set(data.sources)]);
  });
