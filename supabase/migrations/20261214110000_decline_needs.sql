-- 14 Dec 2026: Handova can decline a need it won't publish, with a message to the organisation.
-- A declined need goes back to draft (private, uses no place) and is marked with declined_at. The organisation sees
-- Handova's message on the need and in its notifications, gets no "please update" reminders, and can't send that
-- need for review again: it posts a new need instead.
alter table public.needs add column if not exists declined_at timestamptz;
-- needs uses per-column read permissions: a new column needs its own grant, or every needs page fails.
grant select (declined_at) on public.needs to anon, authenticated;

create or replace function public.admin_review_need(p_need uuid, p_decision text, p_note text)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare n public.needs; note text := left(trim(coalesce(p_note, '')), 1000);
begin
  if not public.is_admin() then raise exception 'Administrator access required.'; end if;
  select * into n from public.needs where id = p_need for update;
  if not found then raise exception 'Need not found.'; end if;
  if n.status <> 'pending' then raise exception 'This need is not waiting for review.'; end if;
  if p_decision = 'approved' then
    if not public.org_is_approved(n.organisation_id) then
      raise exception 'Approve the organisation first. The need stays pending until then.';
    end if;
    update public.needs set status = 'open' where id = p_need;
    perform public.notify_org(n.organisation_id, 'need_decision', 'Your need is live', coalesce(nullif(trim(p_note), ''), n.title), '#org/needs/' || p_need);
    -- First time live: tell professionals (a need reopened later doesn't alert everyone again).
    if n.approved_at is null then perform public.notify_new_need(p_need); end if;
  elsif p_decision = 'changes_requested' then
    if note = '' then raise exception 'Write a note so the organisation knows what to change.'; end if;
    update public.needs set status = 'draft', review_note = note where id = p_need;
    perform public.notify_org(n.organisation_id, 'need_decision', 'Please update your need', note, '#org/needs/' || p_need);
  elsif p_decision = 'rejected' then
    if length(note) < 5 then raise exception 'Write a short message so the organisation knows why.'; end if;
    update public.needs set status = 'draft', review_note = note, declined_at = now() where id = p_need;
    -- No "please update your need" reminders for a need that can't be sent again.
    update public.review_rounds set reminders_off = true where target_type = 'need' and target_id = p_need and resent_at is null;
    perform public.notify_org(n.organisation_id, 'need_decision', 'Handova couldn’t accept your need', n.title || ': ' || left(note, 600), '#org/needs/' || p_need);
    insert into public.admin_actions (admin_id, action, target_type, target_id, detail)
    values (auth.uid(), 'need_declined', 'need', p_need, jsonb_build_object('reason', note, 'title', n.title));
  else
    raise exception 'Choose approve, ask for changes or decline.';
  end if;
end $function$;

-- need_guard as before, plus: a declined need can't be sent for review again.
create or replace function public.need_guard()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare adm boolean := public.is_admin();
begin
  if tg_op = 'UPDATE' then
    if new.organisation_id <> old.organisation_id then raise exception 'A need cannot move to another organisation.'; end if;
    if old.status in ('open', 'closed') and new.status in ('draft', 'pending') then raise exception 'Close a published need instead of returning it to draft.'; end if;
    if not adm and old.declined_at is not null and new.status = 'pending' then
      raise exception 'Handova declined this need, so it can’t be sent for review again. You can post a new need instead.';
    end if;
  end if;
  if not adm and new.status = 'closed' and (tg_op = 'INSERT' or old.status in ('draft', 'pending')) then
    raise exception 'Only a need Handova has approved can be closed. Send it for review first.';
  end if;
  if new.status = 'open' and (tg_op = 'INSERT' or old.status <> 'open') then
    if not adm and not (tg_op = 'UPDATE' and old.status = 'closed' and old.approved_at is not null) then
      raise exception 'Send your need for review. Handova checks every need and opens it once it is approved.';
    end if;
    if not adm and public.endorsement_overdue(new.organisation_id) then
      raise exception 'A finished contribution has been waiting for your endorsement for more than 14 days. Finish and endorse it first.';
    end if;
    if not public.org_is_approved(new.organisation_id) then
      raise exception 'The organisation must be approved before its needs can open.';
    end if;
    if public.needs_in_use(new.organisation_id, new.id, false) >= 3 then
      raise exception 'An organisation can have up to 3 needs open or in progress at a time. Finish or close one first.';
    end if;
    if new.deadline is not null and new.deadline < current_date + 7 then
      raise exception 'Fewer than 7 days are left to apply. Ask the organisation for a later apply-by date first: professionals need at least two weeks.';
    end if;
    new.approved_at := coalesce(new.approved_at, now());
    new.review_note := null;
  end if;
  if tg_op = 'UPDATE' and old.status = 'open' and new.status = 'closed' then
    perform public.notify(a.user_id, 'application_decision', 'The need you applied to is closed',
      new.title || ': it is no longer taking applications. Thank you for applying.', '#workspace')
      from public.applications a where a.need_id = new.id and a.status = 'pending';
    update public.conversations c set status = 'closed', closed_reason = 'Need closed', closed_at = now()
      from public.applications a where a.need_id = new.id and a.status = 'pending' and c.need_id = new.id and c.user_id = a.user_id and c.status = 'open';
    update public.applications set status = 'declined', decided_at = now() where need_id = new.id and status = 'pending';
    perform public.notify(i.user_id, 'invitation', 'An invitation is no longer open',
      new.title || ': this need is no longer taking anyone new. Thank you.', '#workspace')
      from public.invitations i where i.need_id = new.id and i.status = 'pending';
    update public.invitations set status = 'declined', decided_at = now() where need_id = new.id and status = 'pending';
    new.requested_deadline := null;
  end if;
  if new.status = 'pending' and (tg_op = 'INSERT' or old.status <> 'pending') then
    if not adm and exists (select 1 from public.organisations o where o.id = new.organisation_id and o.status in ('suspended', 'rejected')) then
      raise exception 'Your organisation can’t send needs for review at the moment. Write to hello@handova.org if you have questions.';
    end if;
    if not adm and public.endorsement_overdue(new.organisation_id) then
      raise exception 'A finished contribution has been waiting for your endorsement for more than 14 days. Finish and endorse it first, then you can send new needs for review.';
    end if;
    if public.needs_in_use(new.organisation_id, new.id, true) >= 3 then
      raise exception 'You already have 3 needs open, waiting for review or in progress. When one is finished or closed, you can send another.';
    end if;
    if not adm and new.deadline is not null and new.deadline < current_date + 14 then
      raise exception 'Choose an apply-by date at least two weeks from today, so professionals have time to apply.';
    end if;
    new.review_note := null;
    perform public.notify_admins('need_submitted', 'A need is waiting for review', new.title, '#admin');
  end if;
  if tg_op = 'UPDATE' and not adm and old.status in ('open', 'closed')
     and (new.title, new.description, new.output, new.skills, new.languages, new.hours, new.location, new.country, new.deadline, new.places, new.arrangement)
     is distinct from (old.title, old.description, old.output, old.skills, old.languages, old.hours, old.location, old.country, old.deadline, old.places, old.arrangement) then
    raise exception 'A live need can’t be edited. Stop applications and send a corrected copy for review.';
  end if;
  if tg_op = 'UPDATE' and not adm and new.requested_deadline is not null and new.requested_deadline is distinct from old.requested_deadline
     and coalesce(current_setting('handova.requesting_deadline', true), '') <> 'on' then
    raise exception 'Ask for a new apply-by date from the need’s page.';
  end if;
  return new;
end $function$;
