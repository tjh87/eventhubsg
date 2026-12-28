import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
export const readFeatures = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./features.server")).settings(),
);
export function useFeatures() {
  return useQuery({
    queryKey: ["site-features"],
    queryFn: () => readFeatures(),
    refetchInterval: 30000,
    staleTime: 10000,
    retry: 1,
  });
}
export const checkAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => (await import("./features.server")).access(context.userId));
export const saveFeature = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ key: z.enum(["provenance", "health", "districts"]), on: z.boolean() }))
  .handler(async ({ context, data }) =>
    (await import("./features.server")).change(context.userId, data.key, data.on),
  );
