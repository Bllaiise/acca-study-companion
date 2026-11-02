// OAuth storage for the Claude connector (service role only). Codes and tokens are kept as SHA-256 hashes.
import { ACCESS_SECONDS, CODE_SECONDS, REFRESH_DAYS, randomToken, sha256 } from "./oauth";

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];
const inSeconds = (s: number) => new Date(Date.now() + s * 1000).toISOString();

export async function registerClient(admin: Admin, name: string | null, redirectUris: string[]) {
  const clientId = `acca_${randomToken(16)}`;
  const { error } = await admin
    .from("oauth_clients")
    .insert({ client_id: clientId, client_name: name, redirect_uris: redirectUris });
  if (error) throw new Error(error.message);
  return clientId;
}

export async function getClient(admin: Admin, clientId: string) {
  const { data } = await admin
    .from("oauth_clients")
    .select("client_id,client_name,redirect_uris")
    .eq("client_id", clientId)
    .maybeSingle();
  return data;
}

export async function createCode(
  admin: Admin,
  c: {
    clientId: string;
    userId: string;
    redirectUri: string;
    challenge: string;
    scope: string | null;
  },
) {
  const code = randomToken(32);
  const { error } = await admin.from("oauth_codes").insert({
    code_hash: await sha256(code),
    client_id: c.clientId,
    user_id: c.userId,
    redirect_uri: c.redirectUri,
    code_challenge: c.challenge,
    scope: c.scope,
    expires_at: inSeconds(CODE_SECONDS),
  });
  if (error) throw new Error(error.message);
  return code;
}

/** Use a code once. Returns its row, or null if unknown, used or expired. */
export async function takeCode(admin: Admin, code: string) {
  const { data } = await admin
    .from("oauth_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("code_hash", await sha256(code))
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .select("*");
  return data?.[0] ?? null;
}

async function pair() {
  const access = randomToken(32),
    refresh = randomToken(32);
  return {
    access,
    refresh,
    access_hash: await sha256(access),
    refresh_hash: await sha256(refresh),
    access_expires_at: inSeconds(ACCESS_SECONDS),
    refresh_expires_at: inSeconds(REFRESH_DAYS * 86400),
  };
}

export async function issueTokens(
  admin: Admin,
  t: { clientId: string; userId: string; scope: string | null },
) {
  const p = await pair();
  const { error } = await admin.from("oauth_tokens").insert({
    client_id: t.clientId,
    user_id: t.userId,
    scope: t.scope,
    access_hash: p.access_hash,
    refresh_hash: p.refresh_hash,
    access_expires_at: p.access_expires_at,
    refresh_expires_at: p.refresh_expires_at,
  });
  if (error) throw new Error(error.message);
  return { access: p.access, refresh: p.refresh, scope: t.scope };
}

/** Swap a refresh token for a new pair (the old one stops working). Null if unknown, revoked or expired. */
export async function rotate(admin: Admin, refresh: string, clientId: string) {
  const p = await pair();
  const { data } = await admin
    .from("oauth_tokens")
    .update({
      access_hash: p.access_hash,
      refresh_hash: p.refresh_hash,
      access_expires_at: p.access_expires_at,
      refresh_expires_at: p.refresh_expires_at,
    })
    .eq("refresh_hash", await sha256(refresh))
    .eq("client_id", clientId)
    .is("revoked_at", null)
    .gt("refresh_expires_at", new Date().toISOString())
    .select("scope");
  if (!data?.length) return null;
  return { access: p.access, refresh: p.refresh, scope: data[0]!.scope };
}

/** The user behind a bearer token, or null. */
export async function verifyAccess(admin: Admin, token: string) {
  const { data } = await admin
    .from("oauth_tokens")
    .select("id,user_id,last_used_at")
    .eq("access_hash", await sha256(token))
    .is("revoked_at", null)
    .gt("access_expires_at", new Date().toISOString())
    .maybeSingle();
  if (!data) return null;
  if (!data.last_used_at || Date.now() - Date.parse(data.last_used_at) > 10 * 60_000) {
    await admin
      .from("oauth_tokens")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", data.id);
  }
  return { tokenId: data.id, userId: data.user_id };
}

/** Is this user still the app's owner? (Tokens stop working otherwise.) */
export async function isOwnerUser(admin: Admin, userId: string) {
  const { data } = await admin.auth.admin.getUserById(userId);
  return (data.user?.email ?? "").toLowerCase() === "seyramblaise@gmail.com";
}
