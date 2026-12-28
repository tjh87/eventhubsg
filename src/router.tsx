import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { nonceHeader } from "./lib/security-headers";
import { routeTree } from "./routeTree.gen";

const renderNonce = createIsomorphicFn()
  .server(() => getRequestHeader(nonceHeader))
  .client(() => document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce);

export const getRouter = () => {
  const queryClient = new QueryClient();
  const nonce = renderNonce();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    ssr: nonce ? { nonce } : {},
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
