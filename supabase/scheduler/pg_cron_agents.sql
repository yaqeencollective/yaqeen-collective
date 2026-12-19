-- One shared scheduler for every agent, on the Supabase project we already pay nothing for.
-- NOT a migration: it needs a secret and a production URL, so it is run by hand in the Supabase SQL editor (never committed with values).
-- Prepared 8 Dec 2026. NOT APPLIED. Scheduled execution is "verified" only after a real scheduled run succeeds (see docs/CRON_SETUP.md).
--
-- Why this instead of Vercel Cron: pg_cron and pg_net are available on the Supabase Free plan; Vercel Hobby cron is daily only and Hobby is
-- non-commercial. It also sends a daily request that touches the database, which prevents the Free plan's inactivity pause.
-- Use ONE scheduler. If you use Vercel Cron on Pro instead, do not also run this (the queue is idempotent per slot, but two wake-ups are waste).

-- 1. Extensions (safe to repeat).
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 2. Store the secret once. Replace the placeholder with the SAME 64-character value you set as CRON_SECRET in Vercel (Production only).
--    Do not paste the real value anywhere that is saved (not into this file, not into chat).
select vault.create_secret('PASTE-THE-SAME-VALUE-AS-CRON_SECRET-HERE', 'yaqeen_cron_secret', 'Bearer secret for /api/cron/agents');

-- 3. Schedule. Replace YOUR-PRODUCTION-DOMAIN with the live site (never a preview URL: previews skip scheduled work and sit behind Vercel login).
--    06:00 UTC daily, matching vercel.json. The route only does work for an enabled agent schedule that is due.
select cron.schedule(
  'yaqeen-agents-wakeup',
  '0 6 * * *',
  $job$
  select net.http_get(
    url := 'https://YOUR-PRODUCTION-DOMAIN/api/cron/agents',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'yaqeen_cron_secret')),
    timeout_milliseconds := 55000
  );
  $job$
);

-- 4. Check it ran (after the next 06:00 UTC): both should show a succeeded row and an HTTP 200 response.
--    select * from cron.job_run_details order by start_time desc limit 5;
--    select id, status_code, left(content, 200) from net._http_response order by created desc limit 5;

-- To stop it:   select cron.unschedule('yaqeen-agents-wakeup');
