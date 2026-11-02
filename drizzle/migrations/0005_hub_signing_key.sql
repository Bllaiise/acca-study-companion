-- Hub summary signing key (ECDSA P-256 private JWK). Kept in this app's own vault; only service_role can read or create it.
CREATE OR REPLACE FUNCTION public.hub_signing_key() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, vault AS $$
  SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'acca_hub_signing_key' LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.hub_signing_key() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hub_signing_key() TO service_role;

-- Stores the key only when none exists; always returns the stored one (so two first runs agree on one key).
CREATE OR REPLACE FUNCTION public.hub_store_signing_key(_jwk text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, vault AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('acca_hub_signing_key'));
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'acca_hub_signing_key') THEN
    PERFORM vault.create_secret(_jwk, 'acca_hub_signing_key', 'Hub summary signing key (private JWK)');
  END IF;
  RETURN (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'acca_hub_signing_key' LIMIT 1);
END;
$$;
REVOKE ALL ON FUNCTION public.hub_store_signing_key(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hub_store_signing_key(text) TO service_role;
