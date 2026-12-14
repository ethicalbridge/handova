-- The calendar subscription link was taken off the Calendar page (14 Dec 2026). Links already made stop working:
-- the feed answers 404 when no token matches, and no new links can be made.
update public.user_settings set calendar_token = null, calendar_token_at = null where calendar_token is not null;
create or replace function public.get_or_create_calendar_token() returns text
language plpgsql security definer set search_path to '' as $$
begin
  raise exception 'Calendar links are not available.';
end $$;
