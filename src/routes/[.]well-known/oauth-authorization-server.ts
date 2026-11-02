import { createFileRoute } from "@tanstack/react-router";
import { authorizationServerMetadata } from "@/lib/oauth";

const headers = { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" };
export const Route = createFileRoute("/.well-known/oauth-authorization-server")({
  server: { handlers: { GET: () => Response.json(authorizationServerMetadata(), { headers }) } },
});
