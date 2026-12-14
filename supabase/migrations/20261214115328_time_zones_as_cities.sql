-- Time zones as cities (Phase 1 of call planning, 14 Dec 2026).
-- Profiles and needs keep their "UTC+2" style labels for display and matching, but a fixed offset cannot follow
-- summer time. Each person now also has a city time zone (for example Asia/Singapore) in user_settings, and each
-- organisation has one on its record. Both are set through the functions below, which check the name.

-- A real time zone name, as Postgres knows it.
create or replace function public.valid_time_zone(p_tz text)
 returns boolean language sql stable set search_path to ''
as $function$
  select p_tz is not null and length(p_tz) <= 64 and exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_tz);
$function$;
grant execute on function public.valid_time_zone(text) to anon, authenticated;

alter table public.user_settings add column if not exists time_zone text
  check (time_zone is null or public.valid_time_zone(time_zone));
alter table public.organisations add column if not exists time_zone text
  check (time_zone is null or public.valid_time_zone(time_zone));
-- Readable like the other columns; written only through the functions below.
grant select (time_zone) on public.user_settings to authenticated;
grant select (time_zone) on public.organisations to anon, authenticated;

-- The usual time zone for an organisation's country (and, for Indonesia, its city). Null when a country has
-- several time zones and the city doesn't say which: the organisation is then asked to choose.
create or replace function public.default_time_zone(p_country text, p_city text default '')
 returns text language sql immutable set search_path to ''
as $function$
  select case
    when p_country ilike 'indonesia' then case
      when coalesce(p_city, '') ~* '(bali|denpasar|ubud|lombok|mataram|makassar|sulawesi|kupang|nusa tenggara|flores)' then 'Asia/Makassar'
      when coalesce(p_city, '') ~* '(papua|jayapura|maluku|ambon|sorong|manokwari)' then 'Asia/Jayapura'
      when coalesce(p_city, '') ~* '(pontianak|kayong|kalimantan barat|west kalimantan|palangka|kalimantan tengah|central kalimantan)' then 'Asia/Pontianak'
      when coalesce(p_city, '') ~* '(jakarta|java|jawa|bandung|surabaya|yogyakarta|semarang|sumatra|sumatera|medan|padang|palembang|aceh|lampung|riau)' then 'Asia/Jakarta'
      else null end
    else case lower(trim(p_country))
      when 'afghanistan' then 'Asia/Kabul'
      when 'bangladesh' then 'Asia/Dhaka'
      when 'benin' then 'Africa/Porto-Novo' when 'bénin' then 'Africa/Porto-Novo'
      when 'bhutan' then 'Asia/Thimphu'
      when 'bolivia' then 'America/La_Paz'
      when 'bosnia and herzegovina' then 'Europe/Sarajevo'
      when 'burkina faso' then 'Africa/Ouagadougou'
      when 'burundi' then 'Africa/Bujumbura'
      when 'cambodia' then 'Asia/Phnom_Penh'
      when 'cameroon' then 'Africa/Douala' when 'cameroun' then 'Africa/Douala'
      when 'colombia' then 'America/Bogota'
      when 'costa rica' then 'America/Costa_Rica'
      when 'côte d''ivoire' then 'Africa/Abidjan' when 'cote d''ivoire' then 'Africa/Abidjan' when 'ivory coast' then 'Africa/Abidjan'
      when 'dominican republic' then 'America/Santo_Domingo'
      when 'ecuador' then 'America/Guayaquil'
      when 'egypt' then 'Africa/Cairo'
      when 'el salvador' then 'America/El_Salvador'
      when 'ethiopia' then 'Africa/Addis_Ababa'
      when 'gambia' then 'Africa/Banjul' when 'the gambia' then 'Africa/Banjul'
      when 'ghana' then 'Africa/Accra'
      when 'guatemala' then 'America/Guatemala'
      when 'guinea' then 'Africa/Conakry' when 'guinée' then 'Africa/Conakry'
      when 'haiti' then 'America/Port-au-Prince' when 'haïti' then 'America/Port-au-Prince'
      when 'honduras' then 'America/Tegucigalpa'
      when 'india' then 'Asia/Kolkata'
      when 'jordan' then 'Asia/Amman'
      when 'kenya' then 'Africa/Nairobi'
      when 'kyrgyzstan' then 'Asia/Bishkek'
      when 'lebanon' then 'Asia/Beirut'
      when 'lesotho' then 'Africa/Maseru'
      when 'liberia' then 'Africa/Monrovia'
      when 'madagascar' then 'Indian/Antananarivo'
      when 'malawi' then 'Africa/Blantyre'
      when 'mali' then 'Africa/Bamako'
      when 'mauritania' then 'Africa/Nouakchott' when 'mauritanie' then 'Africa/Nouakchott'
      when 'morocco' then 'Africa/Casablanca' when 'maroc' then 'Africa/Casablanca'
      when 'mozambique' then 'Africa/Maputo' when 'moçambique' then 'Africa/Maputo'
      when 'myanmar' then 'Asia/Yangon'
      when 'namibia' then 'Africa/Windhoek'
      when 'nepal' then 'Asia/Kathmandu'
      when 'nicaragua' then 'America/Managua'
      when 'niger' then 'Africa/Niamey'
      when 'nigeria' then 'Africa/Lagos'
      when 'pakistan' then 'Asia/Karachi'
      when 'palestine' then 'Asia/Gaza'
      when 'paraguay' then 'America/Asuncion'
      when 'peru' then 'America/Lima' when 'perú' then 'America/Lima'
      when 'philippines' then 'Asia/Manila'
      when 'rwanda' then 'Africa/Kigali'
      when 'senegal' then 'Africa/Dakar' when 'sénégal' then 'Africa/Dakar'
      when 'sierra leone' then 'Africa/Freetown'
      when 'somalia' then 'Africa/Mogadishu'
      when 'south africa' then 'Africa/Johannesburg'
      when 'south sudan' then 'Africa/Juba'
      when 'sri lanka' then 'Asia/Colombo'
      when 'sudan' then 'Africa/Khartoum'
      when 'tanzania' then 'Africa/Dar_es_Salaam'
      when 'thailand' then 'Asia/Bangkok'
      when 'togo' then 'Africa/Lome'
      when 'tunisia' then 'Africa/Tunis'
      when 'turkey' then 'Europe/Istanbul' when 'türkiye' then 'Europe/Istanbul'
      when 'uganda' then 'Africa/Kampala'
      when 'ukraine' then 'Europe/Kyiv'
      when 'uruguay' then 'America/Montevideo'
      when 'venezuela' then 'America/Caracas'
      when 'vietnam' then 'Asia/Ho_Chi_Minh' when 'viet nam' then 'Asia/Ho_Chi_Minh'
      when 'yemen' then 'Asia/Aden'
      when 'zambia' then 'Africa/Lusaka'
      when 'zimbabwe' then 'Africa/Harare'
      else null end
  end;
$function$;

-- Organisations that exist today get the usual time zone of their country; new ones get it when they register.
-- The review guard on organisations is told this is not a change to review (as when a suggestion is applied).
select set_config('handova.applying_suggestion', 'on', true);
update public.organisations set time_zone = public.default_time_zone(country, city)
 where time_zone is null and public.valid_time_zone(public.default_time_zone(country, city));
select set_config('handova.applying_suggestion', '', true);

create or replace function public.organisation_default_time_zone()
 returns trigger language plpgsql set search_path to ''
as $function$
begin
  if new.time_zone is null and public.valid_time_zone(public.default_time_zone(new.country, new.city)) then
    new.time_zone := public.default_time_zone(new.country, new.city);
  end if;
  return new;
end $function$;
revoke all on function public.organisation_default_time_zone() from public, anon, authenticated;
create or replace trigger organisations_default_time_zone before insert on public.organisations
  for each row execute function public.organisation_default_time_zone();

-- Your own time zone (a city name such as Asia/Singapore). Empty clears it.
create or replace function public.set_my_time_zone(p_tz text)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare uid uuid := auth.uid(); tz text := nullif(trim(coalesce(p_tz, '')), '');
begin
  if uid is null then raise exception 'Please sign in.'; end if;
  if tz is not null and not public.valid_time_zone(tz) then raise exception 'Choose a time zone from the list.'; end if;
  insert into public.user_settings (user_id, time_zone, updated_at) values (uid, tz, now())
  on conflict (user_id) do update set time_zone = excluded.time_zone, updated_at = now();
end $function$;
revoke all on function public.set_my_time_zone(text) from public, anon;
grant execute on function public.set_my_time_zone(text) to authenticated;

-- An organisation's time zone, set by any of its members. It doesn't need Handova's review.
create or replace function public.set_org_time_zone(p_org uuid, p_tz text)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare tz text := nullif(trim(coalesce(p_tz, '')), '');
begin
  if not public.is_org_member(p_org) then raise exception 'You are not a member of this organisation.'; end if;
  if tz is not null and not public.valid_time_zone(tz) then raise exception 'Choose a time zone from the list.'; end if;
  -- Not a change Handova reviews: the review guard lets it through, as when a suggestion is applied.
  perform set_config('handova.applying_suggestion', 'on', true);
  update public.organisations set time_zone = tz where id = p_org;
  perform set_config('handova.applying_suggestion', '', true);
end $function$;
revoke all on function public.set_org_time_zone(uuid, text) from public, anon;
grant execute on function public.set_org_time_zone(uuid, text) to authenticated;

-- The time zones that matter in one conversation: yours, the professional's and the organisation's.
-- Only the two parties can ask, and the professional's own time zone is shared with the organisation only
-- once both have signed (calls are planned only then).
create or replace function public.party_time_zones(p_conversation uuid)
 returns table(mine text, professional text, organisation text)
 language plpgsql stable security definer set search_path to ''
as $function$
declare c record; live boolean;
begin
  select v.id, v.user_id, n.organisation_id into c from public.conversations v join public.needs n on n.id = v.need_id where v.id = p_conversation;
  if c.id is null or not public.is_conversation_party(p_conversation) then raise exception 'You are not part of this conversation.'; end if;
  live := exists (select 1 from public.engagements e join public.conversations v on v.need_id = e.need_id and v.user_id = e.user_id
                  where v.id = p_conversation and e.status in ('active', 'completed'));
  return query select
    (select s.time_zone from public.user_settings s where s.user_id = auth.uid()),
    case when c.user_id = auth.uid() or live then (select s.time_zone from public.user_settings s where s.user_id = c.user_id) end,
    (select o.time_zone from public.organisations o where o.id = c.organisation_id);
end $function$;
revoke all on function public.party_time_zones(uuid) from public, anon;
grant execute on function public.party_time_zones(uuid) to authenticated;
