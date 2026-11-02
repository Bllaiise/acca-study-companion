// OAuth 2.1 for the Claude connector: metadata, redirect checks and PKCE. Pure functions, tested in src/test/oauth.test.ts.

export const APP_URL = "https://acca-study-compass.lovable.app";
export const MCP_URL = `${APP_URL}/api/mcp`;
export const SCOPE = "acca";

export const ACCESS_SECONDS = 60 * 60; // 1 hour
export const REFRESH_DAYS = 90;
export const CODE_SECONDS = 10 * 60;

/** RFC 9728: where Claude finds the authorization server for the MCP endpoint. */
export const protectedResourceMetadata = () => ({
  resource: MCP_URL,
  authorization_servers: [APP_URL],
  scopes_supported: [SCOPE],
  bearer_methods_supported: ["header"],
  resource_name: "ACCA Study Companion",
});

/** RFC 8414 authorization server metadata. Public clients with PKCE (S256) only. */
export const authorizationServerMetadata = () => ({
  issuer: APP_URL,
  authorization_endpoint: `${APP_URL}/oauth/authorize`,
  token_endpoint: `${APP_URL}/api/oauth/token`,
  registration_endpoint: `${APP_URL}/api/oauth/register`,
  response_types_supported: ["code"],
  grant_types_supported: ["authorization_code", "refresh_token"],
  code_challenge_methods_supported: ["S256"],
  token_endpoint_auth_methods_supported: ["none"],
  scopes_supported: [SCOPE, "offline_access"],
});

/** Only Claude may connect: its hosted callback, or a loopback address (Claude Code). Anything else could be phishing. */
export const CLAUDE_CALLBACKS = [
  "https://claude.ai/api/mcp/auth_callback",
  "https://claude.com/api/mcp/auth_callback",
];
export function redirectUriAllowed(uri: string): boolean {
  if (CLAUDE_CALLBACKS.includes(uri)) return true;
  try {
    const u = new URL(uri);
    return (
      !u.hash &&
      !u.username &&
      u.protocol === "http:" &&
      (u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "[::1]")
    );
  } catch {
    return false;
  }
}

/** Does the redirect in the request match one the client registered? Loopback addresses match on any port (RFC 8252). */
export function redirectMatches(registered: string[], given: string): boolean {
  if (registered.includes(given)) return true;
  let g: URL;
  try {
    g = new URL(given);
  } catch {
    return false;
  }
  if (g.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]"].includes(g.hostname))
    return false;
  return registered.some((r) => {
    try {
      const u = new URL(r);
      return (
        u.protocol === "http:" &&
        u.hostname === g.hostname &&
        u.pathname === g.pathname &&
        u.search === g.search
      );
    } catch {
      return false;
    }
  });
}

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

export function randomToken(bytes = 32): string {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return b64url(a);
}

export async function sha256(text: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** PKCE S256: base64url(sha256(verifier)) must equal the challenge. */
export async function pkceMatches(verifier: string, challenge: string): Promise<boolean> {
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier)) return false;
  const d = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
  );
  return b64url(d) === challenge;
}

export const oauthError = (error: string, description: string, status = 400) =>
  Response.json(
    { error, error_description: description },
    { status, headers: { "cache-control": "no-store", "access-control-allow-origin": "*" } },
  );
