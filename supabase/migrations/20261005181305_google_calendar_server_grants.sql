-- The staging Data API has automatic table exposure disabled. The Calendar Edge
-- Functions use the service role server-side; grant only their required tables.
-- RLS remains enabled and anon/authenticated grants are unchanged.
grant select, insert, update, delete on public.google_calendar_connections,
  public.google_oauth_states, public.event_calendar_syncs,
  public.google_calendar_audit to service_role;
grant select (business_timezone, default_event_duration_minutes,
  calendar_reminders_minutes) on public.business_settings to service_role;
