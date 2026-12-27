import { createServerFn } from "@tanstack/react-start";

export const getEventContext = createServerFn({ method: "GET" }).handler(async () => {
  const { publicContext } = await import("./context-cache.server");
  return publicContext();
});
