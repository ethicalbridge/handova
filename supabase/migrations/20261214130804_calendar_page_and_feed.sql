-- Calendar page and calendar subscription (14 Dec 2026).
-- my_calls: every call in the conversations a person takes part in (the same rule as the meetings table), for the
-- Calendar page. A private link (a random 32-byte token in user_settings) lets a calendar app subscribe to the
-- person's calls; the calendar-feed edge function reads them through calendar_feed with the service role.
-- Resetting the link gives a new token, so old subscriptions stop working.

alter table public.user_settings add column if not exists calendar_token text unique
  check (calendar_token is null or calendar_token ~ '^[0-9a-f]{64}$');
alter table public.user_settings add column if not exists calendar_token_at timestamptz;
-- Never readable directly: the owner gets it from the functions below.
revoke select (calendar_token, calendar_token_at) on public.user_settings from anon, authenticated;

create or replace function public.new_calendar_token()
 returns text language sql volatile set search_path to ''
as $function$
  select encode(extensions.gen_random_bytes(32), 'hex');
$function$;
revoke all on function public.new_calendar_token() from public, anon, authenticated;

-- Your subscription link's token, if you made one.
create or replace function public.my_calendar_token()
 returns text language sql stable security definer set search_path to ''
as $function$
  select s.calendar_token from public.user_settings s where s.user_id = auth.uid();
$function$;
revoke all on function public.my_calendar_token() from public, anon;
grant execute on function public.my_calendar_token() to authenticated;

create or replace function public.get_or_create_calendar_token()
 returns text language plpgsql security definer set search_path to ''
as $function$
declare uid uuid := auth.uid(); tok text;
begin
  if uid is null then raise exception 'Please sign in.'; end if;
  insert into public.user_settings (user_id, calendar_token, calendar_token_at, updated_at) values (uid, public.new_calendar_token(), now(), now())
  on conflict (user_id) do update set calendar_token = coalesce(public.user_settings.calendar_token, excluded.calendar_token),
    calendar_token_at = coalesce(public.user_settings.calendar_token_at, excluded.calendar_token_at)
  returning calendar_token into tok;
  return tok;
end $function$;
revoke all on function public.get_or_create_calendar_token() from public, anon;
grant execute on function public.get_or_create_calendar_token() to authenticated;

-- A new token in place of the old one: calendars subscribed with the old link stop updating.
create or replace function public.reset_calendar_token()
 returns text language plpgsql security definer set search_path to ''
as $function$
declare uid uuid := auth.uid(); tok text;
begin
  if uid is null then raise exception 'Please sign in.'; end if;
  insert into public.user_settings (user_id, calendar_token, calendar_token_at, updated_at) values (uid, public.new_calendar_token(), now(), now())
  on conflict (user_id) do update set calendar_token = excluded.calendar_token, calendar_token_at = now(), updated_at = now()
  returning calendar_token into tok;
  return tok;
end $function$;
revoke all on function public.reset_calendar_token() from public, anon;
grant execute on function public.reset_calendar_token() to authenticated;

-- Your calls for the Calendar page: every state, a year back and a year ahead, with both time zones.
create or replace function public.my_calls()
 returns table(id uuid, conversation_id uuid, need_id uuid, organisation_id uuid, need_title text, other_name text, my_side text,
   proposed_side text, starts_at timestamptz, duration_min smallint, status text, link text, my_tz text, other_tz text)
 language sql stable security definer set search_path to ''
as $function$
  select mt.id, mt.conversation_id, v.need_id, n.organisation_id, n.title,
    case when v.user_id = auth.uid() then o.name else coalesce(p.name, 'Professional') end,
    case when v.user_id = auth.uid() then 'professional' else 'organisation' end,
    mt.proposed_side, mt.starts_at, mt.duration_min, mt.status, mt.link,
    case when v.user_id = auth.uid() then us.time_zone else coalesce(us.time_zone, o.time_zone) end,
    case when v.user_id = auth.uid() then o.time_zone else (select s.time_zone from public.user_settings s where s.user_id = v.user_id) end
  from public.meetings mt
  join public.conversations v on v.id = mt.conversation_id
  join public.needs n on n.id = v.need_id
  join public.organisations o on o.id = n.organisation_id
  left join public.profiles p on p.user_id = v.user_id
  left join public.user_settings us on us.user_id = auth.uid()
  where (v.user_id = auth.uid() or public.is_org_member(n.organisation_id))
    and mt.status <> 'replaced'
    and mt.starts_at > now() - interval '365 days' and mt.starts_at < now() + interval '365 days'
  order by mt.starts_at
  limit 500;
$function$;
revoke all on function public.my_calls() from public, anon;
grant execute on function public.my_calls() to authenticated;

-- For the calendar-feed edge function only (service role): the calls of the person who owns this token, from 30 days
-- ago to 180 days ahead, one per calendar entry (ics_uid). Null when the token is unknown. Never the note.
create or replace function public.calendar_feed(p_token text)
 returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
declare uid uuid;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return null; end if;
  select s.user_id into uid from public.user_settings s where s.calendar_token = p_token;
  if uid is null then return null; end if;
  return jsonb_build_object('calls', coalesce((
    select jsonb_agg(to_jsonb(x) order by x.starts_at) from (
      select distinct on (mt.ics_uid) mt.ics_uid, mt.sequence, mt.starts_at, mt.duration_min, mt.status, mt.link, mt.conversation_id,
        n.title as need_title,
        case when v.user_id = uid then o.name else coalesce(p.name, 'Professional') end as other_name
      from public.meetings mt
      join public.conversations v on v.id = mt.conversation_id
      join public.needs n on n.id = v.need_id
      join public.organisations o on o.id = n.organisation_id
      left join public.profiles p on p.user_id = v.user_id
      where (v.user_id = uid or exists (select 1 from public.organisation_members om where om.organisation_id = n.organisation_id and om.user_id = uid))
        and mt.status <> 'replaced'
        and mt.starts_at > now() - interval '30 days' and mt.starts_at < now() + interval '180 days'
      -- A booked time stays the entry while a new time for it is only proposed.
      order by mt.ics_uid, (mt.status in ('confirmed', 'held')) desc, mt.sequence desc, mt.created_at desc
    ) x), '[]'::jsonb));
end $function$;
revoke all on function public.calendar_feed(text) from public, anon, authenticated;
grant execute on function public.calendar_feed(text) to service_role;

-- "Download my data" says whether a calendar subscription link exists, never the link itself.
do $mig$
declare d text;
begin
  d := pg_get_functiondef('public.export_my_data()'::regprocedure);
  if position('''calendar_feed''' in d) > 0 then return; end if;
  d := replace(d, $x$'suspension', (select jsonb_build_object('removed'$x$,
    $x$'calendar_feed', jsonb_build_object('enabled', case when exists (select 1 from public.user_settings cs where cs.user_id = uid and cs.calendar_token is not null) then 'yes' else 'no' end),
    'suspension', (select jsonb_build_object('removed'$x$);
  if position('''calendar_feed''' in d) = 0 then raise exception 'export_my_data: anchor not found'; end if;
  execute d;
end $mig$;
