import { p256 } from "@noble/curves/nist.js";
import { buildPushPayload } from "@block65/webcrypto-web-push";
import { isPushEndpoint } from "./push-rules";

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** VAPID keys derived from the vault seed (never from database rows). */
export async function vapidKeys(seed: string) {
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(seed)),
  );
  const scalar = BigInt("0x" + Array.from(digest, (v) => v.toString(16).padStart(2, "0")).join(""));
  const value = (scalar % (p256.Point.Fn.ORDER - 1n)) + 1n;
  const privateBytes = Uint8Array.from(
    value.toString(16).padStart(64, "0").match(/../g) ?? [],
    (v) => parseInt(v, 16),
  );
  return {
    subject: "mailto:seyramblaise@gmail.com",
    privateKey: base64url(privateBytes),
    publicKey: base64url(p256.getPublicKey(privateBytes, false)),
  };
}

export interface PushMessage {
  title: string;
  body: string;
  url: string;
}

export async function sendPhonePush(
  seed: string,
  endpoint: string,
  keys: { p256dh: string; auth: string },
  message: PushMessage,
) {
  if (!isPushEndpoint(endpoint)) return { expired: true, sent: false };
  const payload = await buildPushPayload(
    { data: JSON.stringify(message), options: { ttl: 3600 } },
    { endpoint, expirationTime: null, keys },
    await vapidKeys(seed),
  );
  const response = await fetch(endpoint, { ...payload, redirect: "manual" });
  return { expired: response.status === 404 || response.status === 410, sent: response.ok };
}

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];

/** Notify every phone of one user (all phones when userId is null: the app has one user). Expired phones are removed. */
export async function pushToUser(
  admin: Admin,
  seed: string,
  userId: string | null,
  message: PushMessage,
) {
  let q = admin.from("push_subscriptions").select("id,endpoint,keys");
  if (userId) q = q.eq("user_id", userId);
  const { data: subs } = await q;
  let sent = 0;
  for (const s of subs ?? []) {
    const keys = s.keys as { p256dh?: string; auth?: string } | null;
    if (!keys?.p256dh || !keys.auth) continue;
    try {
      const r = await sendPhonePush(
        seed,
        s.endpoint,
        { p256dh: keys.p256dh, auth: keys.auth },
        message,
      );
      if (r.expired) await admin.from("push_subscriptions").delete().eq("id", s.id);
      if (r.sent) sent++;
    } catch {
      /* one bad phone must not stop the rest */
    }
  }
  return sent;
}
