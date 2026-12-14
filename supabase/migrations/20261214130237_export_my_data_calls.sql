-- "Download my data" includes calls (14 Dec 2026): every call in a conversation the person takes part in.
do $mig$
declare d text;
begin
  d := pg_get_functiondef('public.export_my_data()'::regprocedure);
  if position('''calls''' in d) > 0 then return; end if;
  d := replace(d, $x$'suspension', (select jsonb_build_object('removed'$x$,
    $x$'calls', coalesce((select jsonb_agg(jsonb_build_object('id', mt.id, 'conversation_id', mt.conversation_id, 'proposed_by_you', mt.proposed_by = uid,
        'starts_at', mt.starts_at, 'duration_minutes', mt.duration_min, 'time_zone_entered', mt.entered_tz, 'link', mt.link, 'note', mt.note,
        'status', mt.status, 'answered_by_you', mt.responded_by = uid, 'answered_at', mt.responded_at, 'created_at', mt.created_at) order by mt.starts_at)
        from public.meetings mt where mt.proposed_by = uid or mt.responded_by = uid or public.is_conversation_party(mt.conversation_id)), '[]'::jsonb),
    'suspension', (select jsonb_build_object('removed'$x$);
  if position('''calls''' in d) = 0 then raise exception 'export_my_data: anchor not found'; end if;
  execute d;
end $mig$;
