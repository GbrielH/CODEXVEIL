-- Modo Festa: o mestre apaga uma sala já encerrada (some da lista de todos os participantes).
-- Só acrescenta uma função; não altera tabela nem dado existente.

create function public.party_delete_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_room public.party_rooms;
begin
  if v_user is null then
    raise exception 'Entre na sua conta.' using errcode = '42501';
  end if;
  select * into v_room from public.party_rooms r where r.id = p_room_id for update;
  if not found or v_room.gm_id <> v_user then
    raise exception 'Só o mestre da sala pode apagá-la.' using errcode = '42501';
  end if;
  if v_room.status <> 'fim' then
    raise exception 'Encerre a partida antes de apagar a sala.' using errcode = '22023';
  end if;
  -- Jogadores, rodadas, ações e votos saem em cascata.
  delete from public.party_rooms r where r.id = p_room_id;
end;
$$;

revoke all on function public.party_delete_room(uuid) from public, anon;
grant execute on function public.party_delete_room(uuid) to authenticated;
