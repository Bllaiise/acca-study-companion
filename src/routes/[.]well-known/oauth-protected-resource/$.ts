import { createFileRoute } from "@tanstack/react-router";
import { protectedResourceMetadata } from "@/lib/oauth";

/** Path-suffixed form (/.well-known/oauth-protected-resource/api/mcp) that clients may probe. */
export const Route = createFileRoute("/.well-known/oauth-protected-resource/$")({
  server: {
    handlers: {
      GET: () =>
        Response.json(protectedResourceMetadata(), {
          headers: { "access-control-allow-origin": "*" },
        }),
    },
  },
});
