-- Issue tracker: an item can be marked as a priority (31 Dec 2026), whatever its score. It comes first on the dashboard.
alter table public.hub_issues add column priority boolean not null default false;
