-- Música da mesa: o mestre vê, na Call, quem ainda precisa conectar o Spotify.
-- Só diz quem falta. Não mostra a conexão, o plano da conta nem o que a pessoa ouve.
create function public.call_music_pending(p_room_id uuid)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select p.user_id
  from public.call_participants p
  join public.call_rooms r on r.id = p.room_id
  left join public.spotify_accounts a on a.user_id = p.user_id
  where p.room_id = p_room_id
    and p.status = 'approved'
    and p.left_at is null
    and r.campaign_id is not null
    and r.status = 'active'
    and private.can_manage_campaign(r.campaign_id)
    -- Mestre ainda na espera (ou recusado) não lê quem está na sala.
    and private.can_access_call_content(r.id)
    and (a.user_id is null or a.status = 'reconectar');
$$;
comment on function public.call_music_pending(uuid) is
  'Quem está na Call e ainda precisa conectar o Spotify. Vazio para quem não é mestre da campanha.';
revoke all on function public.call_music_pending(uuid) from public, anon;
grant execute on function public.call_music_pending(uuid) to authenticated;
