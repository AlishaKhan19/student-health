-- ============================================================================
-- Student Health — 004 explicit Data API grants
--
-- Some projects do not automatically grant table privileges to the anon,
-- authenticated and service_role database roles. Without these grants the
-- Data API returns "permission denied for table ..." even when RLS policies
-- are correct. RLS still applies to anon/authenticated, so this does not
-- expose private rows.
--
-- Run after 003_functions.sql. Safe to re-run.
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public
  to anon, authenticated, service_role;

grant execute on all functions in schema public
  to anon, authenticated, service_role;

-- The admin aggregates must stay service-role only. (003 also does this;
-- repeated here so this file is safe to run on its own.)
revoke all on function public.admin_overview() from public, anon, authenticated;
revoke all on function public.admin_report(date, date) from public, anon, authenticated;
grant execute on function public.admin_overview() to service_role;
grant execute on function public.admin_report(date, date) to service_role;
