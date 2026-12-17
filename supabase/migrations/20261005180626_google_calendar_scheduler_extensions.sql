-- Required by the optional, environment-specific Google Calendar reconciliation job.
-- The job URL and shared secret are configured separately per Supabase project.
create extension if not exists pg_cron;
create extension if not exists pg_net;
