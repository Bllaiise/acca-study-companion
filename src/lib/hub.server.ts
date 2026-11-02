// Server side of the Hub summary: the private key lives only in this app's vault (read through
// service-role-only functions) and is never logged or returned to a browser.
import type { SupabaseClient } from "@supabase/supabase-js";
import { generateHubKey, hubBody, publicJwk, signHubBody, HUB_INGEST_URL, type HubItem } from "@/lib/hub";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = SupabaseClient<any, any, any>;

/** This app's private signing key. With create, makes and stores one the first time (a race keeps the first stored). */
export async function hubKey(admin: Admin, create: boolean): Promise<JsonWebKey | null> {
  const { data, error } = await admin.rpc("hub_signing_key");
  if (error) throw new Error("Hub key unavailable");
  if (data) return JSON.parse(String(data)) as JsonWebKey;
  if (!create) return null;
  const fresh = await generateHubKey();
  const { data: stored, error: storeError } = await admin.rpc("hub_store_signing_key", { _jwk: JSON.stringify(fresh) });
  if (storeError || !stored) throw new Error("Hub key not stored");
  return JSON.parse(String(stored)) as JsonWebKey;
}


/** Signs and sends today's summary. Throws with a short reason when the Hub does not accept it. */
export async function sendHubSummary(admin: Admin, app: string, items: HubItem[]): Promise<{ status: number }> {
  const key = await hubKey(admin, true);
  if (!key) throw new Error("Hub key missing");
  const body = hubBody(app, items);
  const signature = await signHubBody(key, body);
  const res = await fetch(HUB_INGEST_URL, {
    method: "POST",
    headers: { "content-type": "application/json", "x-hub-app": app, "x-hub-signature": signature },
    body,
  });
  if (!res.ok) throw new Error(`Hub ${res.status}`);
  return { status: res.status };
}
