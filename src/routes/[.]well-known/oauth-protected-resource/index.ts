import { createFileRoute } from "@tanstack/react-router";
import { protectedResourceMetadata } from "@/lib/oauth";

const headers = { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" };
export const Route = createFileRoute("/.well-known/oauth-protected-resource/")({
  server: { handlers: { GET: () => Response.json(protectedResourceMetadata(), { headers }) } },
});
