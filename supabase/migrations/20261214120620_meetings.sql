-- Planning calls inside Handova (Phase 2 of 3, 14 Dec 2026): the database.
-- Either side of a signed contribution proposes a call in the conversation; the other side confirms it, declines it
-- or suggests another time. Calls are only possible once both have signed (engagement status 'active').
-- Each change posts a line in the conversation (a Handova message linked to the call) and tells the other side.
-- Emails for confirmed, changed and cancelled calls carry a calendar file (notify-email). A job every 10 minutes
-- sends reminders 24 hours and 1 hour before, expires unanswered proposals, and marks calls held once they end;
-- the first held call fills in the contribution's "First call" step.
-- No foreign keys yet: the links to conversations, contributions and accounts are added separately, so that
-- removing a conversation or an account later removes or clears its calls (see the note in the pull request).

-- ---------- links people can use for a call (same list as CALL_HOSTS in src/pages/engagement.js) ----------
create or replace function public.call_link_ok(p_link text)
 returns boolean language sql immutable set search_path to ''
as $function$
  select p_link is not null and length(p_link) <= 300
    and p_link ~* '^https://([a-z0-9-]+\.)*(meet\.google\.com|zoom\.us|teams\.microsoft\.com|teams\.live\.com|meet\.jit\.si|whereby\.com)(:[0-9]{1,5})?([/?#][^\s<>"''`]*)?$';
$function$;
grant execute on function public.call_link_ok(text) to anon, authenticated;

-- ---------- the calls ----------
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  engagement_id uuid not null,
  proposed_by uuid,
  proposed_side text not null check (proposed_side in ('professional', 'organisation')),
  starts_at timestamptz not null,
  duration_min smallint not null check (duration_min in (30, 45, 60, 90)),
  entered_tz text not null check (public.valid_time_zone(entered_tz)),
  link text not null default '' check (link = '' or public.call_link_ok(link)),
  note text not null default '' check (length(note) <= 300),
  status text not null default 'proposed' check (status in ('proposed', 'confirmed', 'declined', 'replaced', 'cancelled', 'expired', 'held', 'not_held')),
  replaces_id uuid,
  ics_uid uuid not null default gen_random_uuid(),
  sequence smallint not null default 0,
  responded_by uuid,
  responded_at timestamptz,
  reminded_24h_at timestamptz,
  reminded_1h_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists meetings_conversation_idx on public.meetings (conversation_id, starts_at);
create index if not exists meetings_engagement_idx on public.meetings (engagement_id);
create index if not exists meetings_open_idx on public.meetings (status, starts_at) where status in ('proposed', 'confirmed');
alter table public.meetings enable row level security;
-- The two sides read their calls; every change goes through the functions below. Handova admins see only the
-- first-call state and date (admin_first_calls), never times, links or notes.
create policy meetings_read on public.meetings for select to authenticated using (public.is_conversation_party(conversation_id));
revoke all on public.meetings from public, anon, authenticated;
grant select on public.meetings to authenticated;

-- A conversation line for each change to a call. Only server functions write these columns.
alter table public.messages add column if not exists meeting_id uuid;
alter table public.messages add column if not exists meeting_event text
  check (meeting_event is null or meeting_event in ('proposed', 'confirmed', 'declined', 'cancelled', 'link_changed', 'expired', 'held', 'not_held'));
grant select (meeting_id, meeting_event) on public.messages to authenticated;
create index if not exists messages_meeting_idx on public.messages (meeting_id) where meeting_id is not null;

-- The call that filled in the first-call step, if it was planned on Handova.
alter table public.engagements add column if not exists first_call_meeting_id uuid;
grant select (first_call_meeting_id) on public.engagements to authenticated;

-- ---------- helpers ----------
-- 'Thu 17 Dec, 16:00' in a time zone ('… UTC' when the person has none).
create or replace function public.meeting_when(p_at timestamptz, p_tz text)
 returns text language sql stable set search_path to ''
as $function$
  select case when public.valid_time_zone(p_tz) then to_char(p_at at time zone p_tz, 'Dy FMDD Mon, HH24:MI')
              else to_char(p_at at time zone 'UTC', 'Dy FMDD Mon, HH24:MI') || ' UTC' end;
$function$;

-- Tells one side (or both) about a call, one alert per person, with the time in that person's own time zone.
-- Organisation members without a time zone of their own see the organisation's.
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
  select x.uid, p_kind, left(replace(p_title, '{when}', public.meeting_when(m.starts_at, x.tz)), 200), m.need_title, '#conversation/' || m.conversation_id, m.id
  from (
    select m.pro as uid, (select s.time_zone from public.user_settings s where s.user_id = m.pro) as tz where p_to in ('professional', 'both') and m.pro is not null
    union all
    select om.user_id, coalesce((select s.time_zone from public.user_settings s where s.user_id = om.user_id), m.org_tz)
      from public.organisation_members om where om.organisation_id = m.org and p_to in ('organisation', 'both')
  ) x;
end $function$;
revoke all on function public.meeting_notify(uuid, text, text, text) from public, anon, authenticated;

-- A line in the conversation about a call.
create or replace function public.meeting_line(p_meeting uuid, p_event text, p_body text, p_sender uuid)
 returns void language plpgsql security definer set search_path to ''
as $function$
begin
  insert into public.messages (conversation_id, sender_id, body, kind, meeting_id, meeting_event)
  select mt.conversation_id, p_sender, p_body, 'system', mt.id, p_event from public.meetings mt
   join public.conversations v on v.id = mt.conversation_id where mt.id = p_meeting;
end $function$;
revoke all on function public.meeting_line(uuid, text, text, uuid) from public, anon, authenticated;

-- Which side the signed-in person is on in a conversation: 'professional', 'organisation' or null.
create or replace function public.meeting_side(p_conversation uuid)
 returns text language sql stable security definer set search_path to ''
as $function$
  select case when v.user_id = auth.uid() then 'professional' when public.is_org_member(n.organisation_id) then 'organisation' end
  from public.conversations v join public.needs n on n.id = v.need_id where v.id = p_conversation;
$function$;
revoke all on function public.meeting_side(uuid) from public, anon, authenticated;

-- At most 10 changes to calls per person in 24 hours.
create or replace function public.meeting_rate_check(p_user uuid)
 returns void language plpgsql security definer set search_path to ''
as $function$
begin
  if (select count(*) from public.messages m where m.sender_id = p_user and m.meeting_id is not null and m.created_at > now() - interval '24 hours') >= 10 then
    raise exception 'You have made 10 changes to calls in the last 24 hours, the daily limit. Please try again tomorrow.';
  end if;
end $function$;
revoke all on function public.meeting_rate_check(uuid) from public, anon, authenticated;

-- The live contribution behind a conversation (both signed), or null.
create or replace function public.meeting_engagement(p_conversation uuid)
 returns uuid language sql stable security definer set search_path to ''
as $function$
  select e.id from public.engagements e join public.conversations v on v.need_id = e.need_id and v.user_id = e.user_id
  where v.id = p_conversation and e.status = 'active' order by e.created_at desc limit 1;
$function$;
revoke all on function public.meeting_engagement(uuid) from public, anon, authenticated;

-- ---------- what people do ----------
-- Propose a call. p_replaces: suggest another time for a proposed or confirmed call (a confirmed call stays booked
-- until the new time is confirmed). Only one proposal waits for an answer in a conversation at a time.
create or replace function public.propose_meeting(p_conversation uuid, p_starts_at timestamptz, p_duration integer, p_entered_tz text,
  p_link text default '', p_note text default '', p_replaces uuid default null)
 returns uuid language plpgsql security definer set search_path to ''
as $function$
declare uid uuid := auth.uid(); side text; eng uuid; old record; old_status text; v_uid uuid; v_seq smallint := 0; new_id uuid;
  lnk text := trim(coalesce(p_link, '')); nt text := trim(coalesce(p_note, ''));
begin
  side := public.meeting_side(p_conversation);
  if uid is null or side is null then raise exception 'You are not part of this conversation.'; end if;
  if not exists (select 1 from public.conversations v where v.id = p_conversation and v.status = 'open') then raise exception 'This conversation is closed.'; end if;
  eng := public.meeting_engagement(p_conversation);
  if eng is null then raise exception 'You can plan calls once you have both signed.'; end if;
  if p_starts_at is null or p_starts_at < now() + interval '30 minutes' then raise exception 'Choose a time at least 30 minutes from now.'; end if;
  if p_starts_at > now() + interval '90 days' then raise exception 'Choose a time in the next 90 days.'; end if;
  if p_duration is null or p_duration not in (30, 45, 60, 90) then raise exception 'Choose how long the call is.'; end if;
  if not public.valid_time_zone(p_entered_tz) then raise exception 'Choose a time zone from the list.'; end if;
  if lnk <> '' and not public.call_link_ok(lnk) then raise exception 'Use a call link from Google Meet, Zoom, Microsoft Teams, Jitsi or Whereby, starting with https://'; end if;
  if length(nt) > 300 then raise exception 'Keep the note to 300 characters.'; end if;
  perform public.meeting_rate_check(uid);
  if p_replaces is not null then
    select * into old from public.meetings where id = p_replaces and conversation_id = p_conversation for update;
    if old.id is null or old.status not in ('proposed', 'confirmed') or old.starts_at <= now() then raise exception 'That call can no longer be changed.'; end if;
    old_status := old.status;
    if old.status = 'confirmed' then v_uid := old.ics_uid; v_seq := old.sequence + 1; end if;
  end if;
  if (select count(*) from public.meetings where conversation_id = p_conversation and status = 'confirmed' and starts_at > now()) >= 5 then
    raise exception 'There are already 5 calls planned in this conversation. Cancel one, or wait until some have taken place.';
  end if;
  -- An earlier proposal still waiting for an answer is replaced by this one.
  update public.meetings set status = 'replaced', updated_at = now() where conversation_id = p_conversation and status = 'proposed';
  insert into public.meetings (conversation_id, engagement_id, proposed_by, proposed_side, starts_at, duration_min, entered_tz, link, note, replaces_id, ics_uid, sequence)
  values (p_conversation, eng, uid, side, date_trunc('minute', p_starts_at), p_duration, p_entered_tz, lnk, nt, p_replaces, coalesce(v_uid, gen_random_uuid()), v_seq)
  returning id into new_id;
  perform public.meeting_line(new_id, 'proposed', case when old_status = 'confirmed' then 'Another time suggested for the call' else 'Call proposed' end, uid);
  perform public.meeting_notify(new_id, case side when 'professional' then 'organisation' else 'professional' end, 'meeting_proposed',
    case when old_status = 'confirmed' then 'New time suggested for your call: {when} your time' else 'Call proposed: {when} your time' end);
  return new_id;
end $function$;
revoke all on function public.propose_meeting(uuid, timestamptz, integer, text, text, text, uuid) from public, anon;
grant execute on function public.propose_meeting(uuid, timestamptz, integer, text, text, text, uuid) to authenticated;

-- Suggest another time for a call, keeping its link and note.
create or replace function public.reschedule_meeting(p_meeting uuid, p_starts_at timestamptz, p_duration integer, p_entered_tz text)
 returns uuid language plpgsql security definer set search_path to ''
as $function$
declare m record;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or public.meeting_side(m.conversation_id) is null then raise exception 'This call isn''t available.'; end if;
  return public.propose_meeting(m.conversation_id, p_starts_at, p_duration, p_entered_tz, m.link, m.note, p_meeting);
end $function$;
revoke all on function public.reschedule_meeting(uuid, timestamptz, integer, text) from public, anon;
grant execute on function public.reschedule_meeting(uuid, timestamptz, integer, text) to authenticated;

-- Answer a proposal from the other side: 'confirm' or 'decline'.
create or replace function public.respond_meeting(p_meeting uuid, p_answer text)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare uid uuid := auth.uid(); m record; side text;
begin
  select * into m from public.meetings where id = p_meeting for update;
  side := case when m.id is null then null else public.meeting_side(m.conversation_id) end;
  if uid is null or side is null then raise exception 'This call isn''t available.'; end if;
  if m.status <> 'proposed' then raise exception 'This proposal has already been answered or replaced.'; end if;
  if side = m.proposed_side then raise exception 'The other side answers this proposal. You can change it or withdraw it.'; end if;
  if m.starts_at <= now() then raise exception 'This time has passed. Suggest another time.'; end if;
  if public.meeting_engagement(m.conversation_id) is null then raise exception 'You can plan calls once you have both signed.'; end if;
  perform public.meeting_rate_check(uid);
  if p_answer = 'confirm' then
    update public.meetings set status = 'confirmed', responded_by = uid, responded_at = now(), updated_at = now() where id = p_meeting;
    -- A new time for a call that was already booked: the old time is no longer planned.
    update public.meetings set status = 'replaced', updated_at = now() where id = m.replaces_id and status = 'confirmed';
    perform public.meeting_line(p_meeting, 'confirmed', 'Call confirmed', uid);
    perform public.meeting_notify(p_meeting, 'both', 'meeting_confirmed', 'Call confirmed: {when} your time');
  elsif p_answer = 'decline' then
    update public.meetings set status = 'declined', responded_by = uid, responded_at = now(), updated_at = now() where id = p_meeting;
    perform public.meeting_line(p_meeting, 'declined', 'Proposed time declined', uid);
    perform public.meeting_notify(p_meeting, m.proposed_side, 'meeting_declined', 'Proposed time declined: {when} your time');
  else
    raise exception 'Choose confirm or decline.';
  end if;
end $function$;
revoke all on function public.respond_meeting(uuid, text) from public, anon;
grant execute on function public.respond_meeting(uuid, text) to authenticated;

-- Cancel a confirmed call (either side), or withdraw your own proposal.
create or replace function public.cancel_meeting(p_meeting uuid)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare uid uuid := auth.uid(); m record; side text;
begin
  select * into m from public.meetings where id = p_meeting for update;
  side := case when m.id is null then null else public.meeting_side(m.conversation_id) end;
  if uid is null or side is null then raise exception 'This call isn''t available.'; end if;
  if m.status not in ('proposed', 'confirmed') or m.starts_at <= now() then raise exception 'This call can no longer be cancelled.'; end if;
  if m.status = 'proposed' and side <> m.proposed_side then raise exception 'To answer this proposal, choose “I can''t make it”.'; end if;
  perform public.meeting_rate_check(uid);
  update public.meetings set status = 'cancelled', sequence = sequence + 1, updated_at = now() where id = p_meeting;
  perform public.meeting_line(p_meeting, 'cancelled', case when m.status = 'proposed' then 'Proposed call withdrawn' else 'Call cancelled' end, uid);
  perform public.meeting_notify(p_meeting, case side when 'professional' then 'organisation' else 'professional' end, 'meeting_cancelled',
    case when m.status = 'proposed' then 'Proposed call withdrawn: {when} your time' else 'Call cancelled: {when} your time' end);
end $function$;
revoke all on function public.cancel_meeting(uuid) from public, anon;
grant execute on function public.cancel_meeting(uuid) to authenticated;

-- Add or change the video link of a proposed or confirmed call.
create or replace function public.update_meeting_link(p_meeting uuid, p_link text)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare uid uuid := auth.uid(); m record; side text; lnk text := trim(coalesce(p_link, ''));
begin
  select * into m from public.meetings where id = p_meeting for update;
  side := case when m.id is null then null else public.meeting_side(m.conversation_id) end;
  if uid is null or side is null then raise exception 'This call isn''t available.'; end if;
  if m.status not in ('proposed', 'confirmed') or m.starts_at + make_interval(mins => m.duration_min) <= now() then raise exception 'This call can no longer be changed.'; end if;
  if lnk <> '' and not public.call_link_ok(lnk) then raise exception 'Use a call link from Google Meet, Zoom, Microsoft Teams, Jitsi or Whereby, starting with https://'; end if;
  if lnk = m.link then return; end if;
  perform public.meeting_rate_check(uid);
  update public.meetings set link = lnk, sequence = sequence + case when m.status = 'confirmed' then 1 else 0 end, updated_at = now() where id = p_meeting;
  perform public.meeting_line(p_meeting, 'link_changed', 'Call link changed', uid);
  perform public.meeting_notify(p_meeting, case side when 'professional' then 'organisation' else 'professional' end,
    case when m.status = 'confirmed' then 'meeting_updated' else 'meeting_link' end, 'Call link changed: {when} your time');
end $function$;
revoke all on function public.update_meeting_link(uuid, text) from public, anon;
grant execute on function public.update_meeting_link(uuid, text) to authenticated;

-- The first call was marked held but didn't happen: either side can undo it within 14 days.
create or replace function public.first_call_not_held(p_engagement uuid)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare uid uuid := auth.uid(); e record; m record;
begin
  select * into e from public.engagements where id = p_engagement for update;
  if e.id is null or not (e.user_id = uid or public.is_org_member(e.organisation_id)) then raise exception 'You are not a party to this contribution.'; end if;
  select * into m from public.meetings where id = e.first_call_meeting_id;
  if m.id is null or m.status <> 'held' then raise exception 'This first call wasn''t planned on Handova. Write to hello@handova.org if the record is wrong.'; end if;
  if m.starts_at < now() - interval '14 days' then raise exception 'It is more than 14 days since this call. Write to hello@handova.org if the record is wrong.'; end if;
  update public.engagements set first_call_at = null, first_call_by = null, first_call_written = false, first_call_meeting_id = null where id = p_engagement;
  update public.meetings set status = 'not_held', updated_at = now() where id = m.id;
  perform public.meeting_line(m.id, 'not_held', 'The first call didn''t happen. Plan another time.', uid);
end $function$;
revoke all on function public.first_call_not_held(uuid) from public, anon;
grant execute on function public.first_call_not_held(uuid) to authenticated;

-- Your proposed and confirmed calls in the next 30 days (and any happening now), with both time zones.
create or replace function public.my_upcoming_calls()
 returns table(id uuid, conversation_id uuid, engagement_id uuid, need_id uuid, need_title text, other_name text, my_side text,
   proposed_side text, starts_at timestamptz, duration_min smallint, status text, link text, my_tz text, other_tz text, replaces_id uuid)
 language sql stable security definer set search_path to ''
as $function$
  select mt.id, mt.conversation_id, mt.engagement_id, v.need_id, n.title,
    case when v.user_id = auth.uid() then o.name else coalesce(p.name, 'Professional') end,
    case when v.user_id = auth.uid() then 'professional' else 'organisation' end,
    mt.proposed_side, mt.starts_at, mt.duration_min, mt.status, mt.link,
    case when v.user_id = auth.uid() then us.time_zone else coalesce(us.time_zone, o.time_zone) end,
    case when v.user_id = auth.uid() then o.time_zone else (select s.time_zone from public.user_settings s where s.user_id = v.user_id) end,
    mt.replaces_id
  from public.meetings mt
  join public.conversations v on v.id = mt.conversation_id
  join public.needs n on n.id = v.need_id
  join public.organisations o on o.id = n.organisation_id
  left join public.profiles p on p.user_id = v.user_id
  left join public.user_settings us on us.user_id = auth.uid()
  where (v.user_id = auth.uid() or public.is_org_member(n.organisation_id))
    and mt.status in ('proposed', 'confirmed')
    and mt.starts_at + make_interval(mins => mt.duration_min) > now() and mt.starts_at < now() + interval '30 days'
  order by mt.starts_at
  limit 50;
$function$;
revoke all on function public.my_upcoming_calls() from public, anon;
grant execute on function public.my_upcoming_calls() to authenticated;

-- Handova admins: the first-call step of each live or finished contribution. State and date only.
create or replace function public.admin_first_calls()
 returns table(engagement_id uuid, state text, on_date date)
 language plpgsql stable security definer set search_path to ''
as $function$
begin
  if not public.is_admin() then raise exception 'Administrator access required.'; end if;
  return query
  select e.id,
    case when e.first_call_at is not null then 'held'
         when x.booked is not null then 'booked'
         when x.proposed then 'proposed'
         else 'none' end,
    case when e.first_call_at is not null then (e.first_call_at at time zone 'UTC')::date
         when x.booked is not null then (x.booked at time zone 'UTC')::date
         else (greatest(e.org_signed_at, e.talent_signed_at) at time zone 'UTC')::date end
  from public.engagements e
  cross join lateral (
    select min(mt.starts_at) filter (where mt.status = 'confirmed' and mt.starts_at > now()) as booked,
           bool_or(mt.status = 'proposed') as proposed
    from public.meetings mt where mt.engagement_id = e.id
  ) x
  where e.status in ('active', 'completed');
end $function$;
revoke all on function public.admin_first_calls() from public, anon;
grant execute on function public.admin_first_calls() to authenticated;

-- ---------- when a contribution ends, its future calls are called off ----------
create or replace function public.meetings_on_engagement_end()
 returns trigger language plpgsql security definer set search_path to ''
as $function$
declare m record;
begin
  for m in select mt.id, mt.status from public.meetings mt where mt.engagement_id = new.id and mt.status in ('proposed', 'confirmed') and mt.starts_at > now() loop
    update public.meetings set status = 'cancelled', sequence = sequence + 1, updated_at = now() where id = m.id;
    perform public.meeting_line(m.id, 'cancelled', 'Call cancelled because the contribution has finished', null);
    if m.status = 'confirmed' then
      perform public.meeting_notify(m.id, 'both', 'meeting_cancelled', 'Call cancelled: {when} your time');
    end if;
  end loop;
  return new;
end $function$;
revoke all on function public.meetings_on_engagement_end() from public, anon, authenticated;
create or replace trigger engagements_meetings_end after update of status on public.engagements
  for each row when (new.status in ('ended', 'completed') and old.status is distinct from new.status)
  execute function public.meetings_on_engagement_end();

-- ---------- every 10 minutes: reminders, expiry, held calls and the first-call step ----------
create or replace function public.meeting_jobs()
 returns integer language plpgsql security definer set search_path to ''
as $function$
declare n integer := 0; m record;
begin
  -- 24 hours before (only for calls confirmed before that point; later ones just had the confirmation email).
  for m in select mt.id from public.meetings mt join public.conversations v on v.id = mt.conversation_id
    where mt.status = 'confirmed' and mt.reminded_24h_at is null
      and mt.starts_at <= now() + interval '24 hours' and mt.starts_at > now() + interval '2 hours'
      and mt.responded_at <= mt.starts_at - interval '24 hours' loop
    update public.meetings set reminded_24h_at = now() where id = m.id;
    perform public.meeting_notify(m.id, 'both', 'meeting_reminder', 'Reminder: call tomorrow, {when} your time');
    n := n + 1;
  end loop;
  -- 1 hour before.
  for m in select mt.id from public.meetings mt join public.conversations v on v.id = mt.conversation_id
    where mt.status = 'confirmed' and mt.reminded_1h_at is null
      and mt.starts_at <= now() + interval '1 hour' and mt.starts_at > now()
      and mt.responded_at <= mt.starts_at - interval '1 hour' loop
    update public.meetings set reminded_1h_at = now() where id = m.id;
    perform public.meeting_notify(m.id, 'both', 'meeting_reminder', 'Reminder: call in 1 hour, {when} your time');
    n := n + 1;
  end loop;
  -- Proposals nobody answered before the time came.
  for m in select mt.id, mt.proposed_side from public.meetings mt join public.conversations v on v.id = mt.conversation_id
    where mt.status = 'proposed' and mt.starts_at <= now() loop
    update public.meetings set status = 'expired', updated_at = now() where id = m.id;
    perform public.meeting_line(m.id, 'expired', 'The proposed time passed without an answer', null);
    perform public.meeting_notify(m.id, m.proposed_side, 'meeting_expired', 'Your proposed call wasn''t answered in time: {when} your time');
    n := n + 1;
  end loop;
  -- Confirmed calls that have ended are held. The first one fills in the contribution's first-call step.
  for m in select mt.id, mt.engagement_id, mt.starts_at from public.meetings mt join public.conversations v on v.id = mt.conversation_id
    where mt.status = 'confirmed' and mt.starts_at + make_interval(mins => mt.duration_min) <= now() order by mt.starts_at loop
    update public.meetings set status = 'held', updated_at = now() where id = m.id;
    update public.engagements set first_call_at = m.starts_at, first_call_by = null, first_call_written = false, first_call_meeting_id = m.id
     where id = m.engagement_id and status = 'active' and first_call_at is null;
    if found then
      perform public.meeting_line(m.id, 'held', 'Your first call is marked as held. If it didn''t happen, either of you can say so on the agreement page within 14 days. Write here what you agreed, so you both have the same record.', null);
    end if;
    n := n + 1;
  end loop;
  return n;
end $function$;
revoke all on function public.meeting_jobs() from public, anon, authenticated;
select cron.schedule('handova-meeting-jobs', '*/10 * * * *', 'select public.meeting_jobs()');

-- ---------- the first-call step as it worked before ----------
-- Writing what was agreed keeps the date of a call already marked held from Handova.
create or replace function public.record_first_call(p_id uuid, p_date date, p_written boolean, p_summary text)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare e record; cid uuid; uid uuid := auth.uid();
begin
  select * into e from public.engagements where id = p_id for update;
  if e.id is null or not (e.user_id = uid or public.is_org_member(e.organisation_id)) then raise exception 'You are not a party to this contribution.'; end if;
  if e.status <> 'active' then raise exception 'You can record the first call once both have signed.'; end if;
  if length(trim(coalesce(p_summary, ''))) < 10 then raise exception 'Add a short summary of what you agreed.'; end if;
  cid := public.conversation_for(e.need_id, e.user_id);
  insert into public.messages (conversation_id, sender_id, body, kind) values (cid, uid, left(trim(p_summary), 4000), 'user');
  update public.engagements set first_call_at = case when first_call_meeting_id is not null then first_call_at else coalesce(p_date::timestamptz, now()) end,
    first_call_by = uid, first_call_written = case when first_call_meeting_id is not null then false else coalesce(p_written, false) end where id = p_id;
end $function$;

-- A week after signing, no reminder about the first call while one is proposed or booked here.
create or replace function public.kickoff_reminders()
 returns integer language plpgsql security definer set search_path to ''
as $function$
declare n integer := 0; k integer;
begin
  -- No first call recorded a week after both signed (once per contribution).
  insert into public.notifications (user_id, kind, title, body, link, ref)
  select x.uid, 'first_call_reminder', 'Have you had your first call yet?', e.scope->>'need_title', '#agreement/' || e.id, e.id
  from public.engagements e
  cross join lateral (select e.user_id as uid union select m.user_id from public.organisation_members m where m.organisation_id = e.organisation_id) x
  where e.status = 'active' and e.first_call_at is null and greatest(e.org_signed_at, e.talent_signed_at) < now() - interval '7 days'
    and x.uid is not null
    -- Not while a call is proposed or booked on Handova (14 Dec 2026).
    and not exists (select 1 from public.meetings mt where mt.engagement_id = e.id and mt.status in ('proposed', 'confirmed'))
    and not exists (select 1 from public.notifications r where r.kind = 'first_call_reminder' and r.ref = e.id and r.user_id = x.uid);
  get diagnostics k = row_count; n := n + k;
  -- A message unanswered for 5 days, in a live contribution (once per message).
  insert into public.notifications (user_id, kind, title, body, link, ref)
  select x.uid, 'reply_reminder', 'Someone is waiting for your reply', nd.title, '#conversation/' || c.id, lm.id
  from public.conversations c
  join public.needs nd on nd.id = c.need_id
  join public.engagements e on e.need_id = c.need_id and e.user_id = c.user_id and e.status in ('awaiting_signatures', 'active')
  cross join lateral (select m.id, m.sender_id, m.created_at from public.messages m where m.conversation_id = c.id and m.kind = 'user' order by m.created_at desc limit 1) lm
  cross join lateral (
    select c.user_id as uid where lm.sender_id is distinct from c.user_id
    union select om.user_id from public.organisation_members om where om.organisation_id = nd.organisation_id and lm.sender_id = c.user_id
  ) x
  where c.status = 'open' and lm.created_at < now() - interval '5 days'
    and not exists (select 1 from public.notifications r where r.kind = 'reply_reminder' and r.ref = lm.id and r.user_id = x.uid);
  get diagnostics k = row_count; n := n + k;
  -- Work delivered but not endorsed: the organisation after 7 and 14 days (once each), Handova after 30.
  insert into public.notifications (user_id, kind, title, body, link, ref)
  select m.user_id, r.kind, r.title, (e.scope->>'talent') || ' · ' || (e.scope->>'need_title'), '#org/needs/' || e.need_id, e.id
  from public.engagements e
  cross join lateral (select public.endorsement_due_since(e.id) as since) d
  cross join lateral (values
    ('endorse_reminder_7', 'Please finish and endorse the work', interval '7 days'),
    ('endorse_reminder_14', 'Finish and endorse the work to keep posting needs', interval '14 days')) r(kind, title, after)
  join public.organisation_members m on m.organisation_id = e.organisation_id
  where e.status = 'active' and d.since < now() - r.after
    and not exists (select 1 from public.notifications x where x.kind = r.kind and x.ref = e.id and x.user_id = m.user_id);
  get diagnostics k = row_count; n := n + k;
  insert into public.notifications (user_id, kind, title, body, link, ref)
  select a.user_id, 'endorse_overdue', 'An endorsement is 30 days overdue', (e.scope->>'organisation') || ' · ' || (e.scope->>'need_title'), '#admin', e.id
  from public.engagements e cross join public.admins a
  where e.status = 'active' and public.endorsement_due_since(e.id) < now() - interval '30 days'
    and not exists (select 1 from public.notifications x where x.kind = 'endorse_overdue' and x.ref = e.id and x.user_id = a.user_id);
  get diagnostics k = row_count; n := n + k;
  -- Two days after a contribution is finished: a reminder of the two-minute questionnaire, once, if not answered or skipped.
  insert into public.notifications (user_id, kind, title, body, link, ref)
  select x.uid, 'survey_reminder', 'Two minutes: how did it go?', e.scope->>'need_title', x.link, e.id
  from public.engagements e
  cross join lateral (
    select e.user_id as uid, '#workspace' as link, 'professional' as k
    union all select m.user_id, '#org', 'organisation' from public.organisation_members m where m.organisation_id = e.organisation_id
  ) x
  where e.status = 'completed' and e.completed_at < now() - interval '2 days' and e.completed_at > now() - interval '30 days' and x.uid is not null
    and not exists (select 1 from public.survey_responses r where r.engagement_id = e.id and r.kind = x.k)
    and not exists (select 1 from public.notifications r where r.kind = 'survey_reminder' and r.ref = e.id and r.user_id = x.uid);
  get diagnostics k = row_count; n := n + k;
  -- An agreement waiting for a signature for 3 days: a reminder to whoever hasn't signed (once). Handova after 14 days.
  insert into public.notifications (user_id, kind, title, body, link, ref)
  select x.uid, 'sign_reminder', 'Your contribution agreement is waiting for your signature', e.scope->>'need_title', '#agreement/' || e.id, e.id
  from public.engagements e
  cross join lateral (
    select e.user_id as uid where e.talent_signed_at is null
    union select m.user_id from public.organisation_members m where m.organisation_id = e.organisation_id and e.org_signed_at is null
  ) x
  where e.status = 'awaiting_signatures' and e.created_at < now() - interval '3 days' and x.uid is not null
    and not exists (select 1 from public.notifications r where r.kind = 'sign_reminder' and r.ref = e.id and r.user_id = x.uid);
  get diagnostics k = row_count; n := n + k;
  insert into public.notifications (user_id, kind, title, body, link, ref)
  select a.user_id, 'sign_overdue', 'An agreement has waited 14 days for a signature', (e.scope->>'organisation') || ' · ' || (e.scope->>'need_title'), '#admin', e.id
  from public.engagements e cross join public.admins a
  where e.status = 'awaiting_signatures' and e.created_at < now() - interval '14 days'
    and not exists (select 1 from public.notifications x where x.kind = 'sign_overdue' and x.ref = e.id and x.user_id = a.user_id);
  get diagnostics k = row_count; n := n + k;
  -- An open need past its apply-by date: tell the organisation once, so it can choose someone or stop applications.
  insert into public.notifications (user_id, kind, title, body, link, ref)
  select m.user_id, 'apply_by_passed', 'The apply-by date has passed', nd.title || '. Choose someone from the applications, or stop applications so the place is free again.', '#org/needs/' || nd.id, nd.id
  from public.needs nd join public.organisation_members m on m.organisation_id = nd.organisation_id
  where nd.status = 'open' and nd.deadline is not null and nd.deadline < current_date
    and not exists (select 1 from public.notifications x where x.kind = 'apply_by_passed' and x.ref = nd.id and x.user_id = m.user_id);
  get diagnostics k = row_count; n := n + k;
  return n;
end $function$;
