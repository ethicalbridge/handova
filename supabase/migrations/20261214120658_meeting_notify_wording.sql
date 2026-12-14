-- Call alerts: "16:00 your time" for people with a time zone, "16:00 UTC" (not "16:00 UTC your time") for the others.
create or replace function public.meeting_notify(p_meeting uuid, p_to text, p_kind text, p_title text)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare m record;
begin
  select mt.id, mt.starts_at, mt.conversation_id, v.user_id as pro, n.organisation_id as org, n.title as need_title, o.time_zone as org_tz
    into m from public.meetings mt join public.conversations v on v.id = mt.conversation_id
    join public.needs n on n.id = v.need_id join public.organisations o on o.id = n.organisation_id where mt.id = p_meeting;
  if m.id is null then return; end if;
  insert into public.notifications (user_id, kind, title, body, link, ref)
  select x.uid, p_kind,
    left(replace(replace(p_title, '{when} your time', public.meeting_when(m.starts_at, x.tz) || case when public.valid_time_zone(x.tz) then ' your time' else '' end),
      '{when}', public.meeting_when(m.starts_at, x.tz)), 200),
    m.need_title, '#conversation/' || m.conversation_id, m.id
  from (
    select m.pro as uid, (select s.time_zone from public.user_settings s where s.user_id = m.pro) as tz where p_to in ('professional', 'both') and m.pro is not null
    union all
    select om.user_id, coalesce((select s.time_zone from public.user_settings s where s.user_id = om.user_id), m.org_tz)
      from public.organisation_members om where om.organisation_id = m.org and p_to in ('organisation', 'both')
  ) x;
end $function$;
revoke all on function public.meeting_notify(uuid, text, text, text) from public, anon, authenticated;
