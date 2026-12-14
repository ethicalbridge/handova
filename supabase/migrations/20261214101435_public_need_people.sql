-- 14 Dec 2026: need cards that are underway or handed over show who is working on them: the professional's name and
-- photo, only when their profile is public. Same published needs as public_need_progress().
create or replace function public.public_need_people()
 returns table(need_id uuid, user_id uuid, name text, photo_url text, status text)
 language sql stable security definer set search_path to ''
as $$
  select distinct on (e.need_id) e.need_id, e.user_id, p.name, p.photo_url, e.status::text
  from public.engagements e
  join public.needs n on n.id = e.need_id
  join public.profiles p on p.user_id = e.user_id
  where e.status in ('awaiting_signatures', 'active', 'completed')
    and n.status in ('open', 'closed') and n.approved_at is not null and public.org_is_approved(n.organisation_id)
    and coalesce(n.review_note, '') not like 'Taken down by Handova%'
    and public.profile_is_public(e.user_id)
  order by e.need_id, e.created_at desc;
$$;
revoke all on function public.public_need_people() from public;
grant execute on function public.public_need_people() to anon, authenticated;
