-- 0004 (2 Nov 2026): NOT YET APPLIED. Creating vault secrets was blocked by a permission check during the automated
-- build; Blaise to approve and run this. It creates the daily job secret and the push key seed (values stay in the
-- vault), enables pg_cron and pg_net, and schedules the daily job at 08:00 UTC.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'acca_cron') THEN
    PERFORM vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'acca_cron', 'Daily job');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'acca_vapid_seed') THEN
    PERFORM vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'acca_vapid_seed', 'Web push key seed');
  END IF;
END $$;

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
SELECT cron.schedule('acca-daily-job', '0 8 * * *', $cron$
  SELECT net.http_post(
    url := 'https://acca-study-compass.lovable.app/api/reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'acca_cron')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
$cron$);
