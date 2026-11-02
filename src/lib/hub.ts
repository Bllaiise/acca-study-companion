// Daily summary for Blaise's Hub (the Today page in Household Money). The body is signed with this app's own
// private key (ECDSA P-256, SHA-256, IEEE P1363 r||s as WebCrypto produces). Only the public key leaves the app.
// Pure apart from WebCrypto; tested in src/test/hub.test.ts.

export const HUB_INGEST_URL = "https://bokor-household-money.lovable.app/api/hub/ingest";
export const HUB_OWNER = "seyramblaise@gmail.com";
export const HUB_MAX_ITEMS = 6;
export const HUB_MAX_BYTES = 8 * 1024;

export type HubTone = "bad" | "warn" | "good" | "neutral";
export interface HubItem { key: string; label: string; value: string; tone: HubTone; href?: string }

const ALG = { name: "ECDSA", namedCurve: "P-256" } as const;

/** The exact JSON that is signed and sent. Throws when it breaks the receiver's limits. */
export function hubBody(app: string, items: HubItem[], now: Date = new Date(), owner = HUB_OWNER): string {
  if (items.length < 1 || items.length > HUB_MAX_ITEMS) throw new Error(`Hub summary needs 1 to ${HUB_MAX_ITEMS} items`);
  const clean = items.map((i) => ({
    key: i.key.slice(0, 40), label: i.label.slice(0, 40), value: i.value.slice(0, 60), tone: i.tone,
    ...(i.href ? { href: i.href } : {}),
  }));
  const body = JSON.stringify({ app, owner, sent_at: now.toISOString(), items: clean });
  if (new TextEncoder().encode(body).length > HUB_MAX_BYTES) throw new Error("Hub summary over 8 KB");
  return body;
}

/** A new private key as a JWK (stored once in the app's own vault). */
export async function generateHubKey(): Promise<JsonWebKey> {
  const pair = (await crypto.subtle.generateKey(ALG, true, ["sign", "verify"])) as CryptoKeyPair;
  return crypto.subtle.exportKey("jwk", pair.privateKey);
}

/** The public half of a private JWK: safe to publish. */
export function publicJwk(priv: JsonWebKey): JsonWebKey {
  if (priv.kty !== "EC" || priv.crv !== "P-256" || !priv.x || !priv.y) throw new Error("Not a P-256 key");
  return { kty: "EC", crv: "P-256", x: priv.x, y: priv.y };
}

export function base64url(bytes: ArrayBuffer | Uint8Array): string {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** base64url signature over the exact body bytes. */
export async function signHubBody(priv: JsonWebKey, body: string): Promise<string> {
  const key = await crypto.subtle.importKey("jwk", { ...priv, key_ops: ["sign"] }, ALG, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(body));
  return base64url(sig);
}
