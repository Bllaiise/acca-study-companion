-- ATX and AA progress links (they contain secret tokens). Stored as JSON {"ATX": url, "AA": url} in vault secret 'acca_linked_sources'.
-- The secret itself is created outside git with vault.create_secret, so the links never appear in the repo.
CREATE OR REPLACE FUNCTION public.linked_sources() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, vault AS $$
  SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'acca_linked_sources' LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.linked_sources() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.linked_sources() TO service_role;
