import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { policySchema } from "./credit-policy";

export const readCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => (await import("./credits.server")).adminCredits(context.userId));

export const saveCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(policySchema)
  .handler(async ({ context, data }) =>
    (await import("./credits.server")).savePolicy(context.userId, data),
  );
