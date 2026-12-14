-- 14 Dec 2026: a messages button on every page (bottom right) lists all your conversations with an unread count.
-- conversation_reads keeps, per person and conversation, when they last read it. Opening a conversation marks it read
-- and also marks its message alerts read, so the bell and the messages button agree.
create table if not exists public.conversation_reads (
  conversation_id uuid not null references public.conversations(id) on update cascade,
  user_id uuid not null,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
alter table public.conversation_reads enable row level security;
create policy conversation_reads_own on public.conversation_reads for select to authenticated using (user_id = auth.uid());
revoke all on public.conversation_reads from anon, authenticated;
grant select on public.conversation_reads to authenticated;

-- Start from what people had already read: everything before their oldest unread message alert counts as read.
insert into public.conversation_reads (conversation_id, user_id, last_read_at)
select c.id, x.user_id, coalesce(min(x.created_at) filter (where x.read_at is null) - interval '1 second', max(x.created_at), now())
from public.conversations c
join public.notifications x on x.link = '#conversation/' || c.id and x.kind = 'message'
group by c.id, x.user_id
on conflict do nothing;

-- Your conversations, newest first, with the other side, the last message and how many you have not read.
create or replace function public.my_conversations()
 returns table(id uuid, need_id uuid, need_title text, status text, other_name text, other_image text, last_body text, last_at timestamptz, last_mine boolean, unread integer)
 language sql stable security definer set search_path to ''
as $$
  with mine as (
    select c.* from public.conversations c where public.is_conversation_party(c.id)
  )
  select c.id, c.need_id, n.title, c.status::text,
    case when c.user_id = auth.uid() then o.name else coalesce(p.name, 'Professional') end,
    case when c.user_id = auth.uid() then o.logo_url else p.photo_url end,
    lm.body, coalesce(lm.created_at, c.created_at), lm.sender_id = auth.uid(),
    (select count(*)::int from public.messages m where m.conversation_id = c.id and m.kind = 'user' and m.sender_id is distinct from auth.uid()
       and m.created_at > coalesce((select r.last_read_at from public.conversation_reads r where r.conversation_id = c.id and r.user_id = auth.uid()), '-infinity'))
  from mine c
  join public.needs n on n.id = c.need_id
  join public.organisations o on o.id = n.organisation_id
  left join public.profiles p on p.user_id = c.user_id
  left join lateral (select m.body, m.created_at, m.sender_id from public.messages m where m.conversation_id = c.id and m.kind = 'user' order by m.created_at desc limit 1) lm on true
  order by coalesce(lm.created_at, c.created_at) desc
  limit 100;
$$;
revoke all on function public.my_conversations() from public, anon;
grant execute on function public.my_conversations() to authenticated;

create or replace function public.mark_conversation_read(p_conversation uuid)
 returns void language plpgsql security definer set search_path to ''
as $$
begin
  if auth.uid() is null or not public.is_conversation_party(p_conversation) then return; end if;
  insert into public.conversation_reads (conversation_id, user_id, last_read_at) values (p_conversation, auth.uid(), now())
    on conflict (conversation_id, user_id) do update set last_read_at = excluded.last_read_at;
  update public.notifications set read_at = now()
   where user_id = auth.uid() and read_at is null and kind in ('message', 'reply_reminder') and link = '#conversation/' || p_conversation;
end $$;
revoke all on function public.mark_conversation_read(uuid) from public, anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
