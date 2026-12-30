-- The issue tracker works like the Julimapea one (30 Dec 2026): each item has notes, and an admin can delete an item
-- added by mistake (the page asks first). Still admins only.
alter table public.hub_issues add column notes text not null default '' check (char_length(notes) <= 4000);
create policy hub_issues_delete on public.hub_issues for delete to authenticated using ((select public.is_admin()));
grant delete on public.hub_issues to authenticated;
