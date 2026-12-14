-- The calendar link's token is read only through my_calendar_token(): signed-in people keep reading the other
-- user_settings columns of their own row, column by column.
revoke select on public.user_settings from authenticated;
grant select (user_id, email_notifications, updated_at, time_zone) on public.user_settings to authenticated;
