import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { installErrorAlerts, reportClientError } from "./lib/error-reporter";

export const getRouter = () => {
  // Reads try the network and fall back to saved data; writes fail at once when offline (with a clear message).
  const queryClient = new QueryClient({ defaultOptions: { queries: { networkMode: "offlineFirst" }, mutations: { networkMode: "always" } } });

  installErrorAlerts();
  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    defaultOnCatch: (error) => reportClientError(error),
  });

  return router;
};
