-- Organisation logo and page for each contribution on an impact CV (14 Dec 2026), with the same visibility rule
-- as public_contributions_v2: published contributions on a public profile, or all of your own.
create or replace function public.public_contribution_orgs(p_user uuid)
returns table(id uuid, organisation_id uuid, logo_url text)
language sql stable security definer set search_path to ''
as $$
  select e.id, o.id, case when o.status = 'approved' then o.logo_url end
  from public.engagements e join public.organisations o on o.id = e.organisation_id
  where e.user_id = p_user and e.status = 'completed' and ((e.public and public.profile_is_public(p_user)) or e.user_id = auth.uid());
$$;
revoke all on function public.public_contribution_orgs(uuid) from public;
grant execute on function public.public_contribution_orgs(uuid) to anon, authenticated;
