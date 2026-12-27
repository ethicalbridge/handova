-- The privacy notice changed on 27 Dec 2026 (version 6): representative wording no longer states that
-- Ethical Bridge LLC has no EU establishment. Keep in step with src/config.js privacyVersion.
create or replace function public.current_policy_version(k text)
 returns text language sql immutable set search_path to ''
as $$ select case k when 'terms' then 'terms-2026-10-20-2' when 'privacy' then 'privacy-2026-12-27-6' else null end $$;
