-- =============================================================================
-- Rodada de 2026-12-22 (tarde):
--   * Quadro em tempo real: `campaign_boards` entra no Realtime (o RLS segue: só mestres recebem).
--   * Sessão extra: sem número e fora da contagem da campanha.
--   * Imagem do Quadro como fundo do mapa: o jogador lê a imagem enquanto o mapa estiver ativo.
--   * Música da mesa pelo Spotify: a faixa e a posição ficam aqui; cada conta guarda a própria
--     conexão, cifrada pelo servidor do site (o banco nunca vê o token aberto).
-- =============================================================================

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.campaign_boards;
  end if;
end;
$$;

-- --- Sessão extra --------------------------------------------------------------------------------
alter table public.sessions add column is_extra boolean not null default false;
comment on column public.sessions.is_extra is
  'Sessão extra: fica fora da numeração da campanha (number nulo).';
alter table public.sessions
  alter column number drop not null,
  alter column number drop default;
-- A renumeração mexe em várias linhas de uma vez: a unicidade é conferida no fim do comando.
alter table public.sessions drop constraint sessions_number_key;
alter table public.sessions
  add constraint sessions_number_key unique (campaign_id, number) deferrable initially immediate,
  add constraint sessions_extra_number check (is_extra = (number is null));

create or replace function private.sessions_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Ajuste de número feito pelo próprio gatilho: não conta como edição da sessão.
  if tg_op = 'UPDATE' and current_setting('codexveil.renumber', true) = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtextextended('codexveil:sessions:' || new.campaign_id::text, 0));
    new.number := case when new.is_extra then null else coalesce(
      (select max(s.number) from public.sessions s where s.campaign_id = new.campaign_id), 0
    ) + 1 end;
    new.version := 1;
    new.created_at := now();
    new.updated_at := now();
  else
    if new.campaign_id is distinct from old.campaign_id then
      raise exception 'Uma sessão não pode mudar de campanha.' using errcode = '42501';
    end if;
    new.number := old.number;
    if new.is_extra and not old.is_extra then
      perform pg_advisory_xact_lock(hashtextextended('codexveil:sessions:' || new.campaign_id::text, 0));
      new.number := null;
    elsif old.is_extra and not new.is_extra then
      -- Volta para o lugar dela na ordem em que as sessões foram criadas.
      perform pg_advisory_xact_lock(hashtextextended('codexveil:sessions:' || new.campaign_id::text, 0));
      new.number := coalesce((
        select max(s.number) from public.sessions s
        where s.campaign_id = new.campaign_id and s.created_at < old.created_at
      ), 0) + 1;
      perform set_config('codexveil.renumber', 'on', true);
      update public.sessions s set number = s.number + 1
      where s.campaign_id = new.campaign_id and s.number >= new.number;
      perform set_config('codexveil.renumber', '', true);
    end if;
    new.version := old.version + 1;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

-- Virou extra: as seguintes andam uma casa, e a contagem da campanha não fica com buraco.
create function private.sessions_close_gap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('codexveil.renumber', 'on', true);
  update public.sessions s set number = s.number - 1
  where s.campaign_id = new.campaign_id and s.number > old.number;
  perform set_config('codexveil.renumber', '', true);
  return null;
end;
$$;
revoke all on function private.sessions_close_gap() from public;
create trigger sessions_close_gap
  after update of is_extra on public.sessions
  for each row when (new.is_extra and not old.is_extra)
  execute function private.sessions_close_gap();

grant insert (is_extra), update (is_extra) on table public.sessions to authenticated;

-- Duplicar uma sessão extra gera outra extra.
create or replace function public.duplicate_session(p_session_id uuid)
returns uuid
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_source public.sessions;
  v_new_id uuid;
begin
  select * into v_source from public.sessions s where s.id = p_session_id;
  if not found or not private.can_manage_campaign(v_source.campaign_id) then
    raise exception 'Sessão não encontrada.' using errcode = 'P0002';
  end if;

  insert into public.sessions (campaign_id, title, scheduled_at, status, is_published, recap, is_extra)
  values (
    v_source.campaign_id,
    left(v_source.title || ' (cópia)', 120),
    null,
    'planned',
    false,
    '',
    v_source.is_extra
  )
  returning id into v_new_id;

  -- A cópia reaproveita os mesmos arquivos de imagem (mesma campanha).
  insert into public.session_blocks (session_id, campaign_id, type, position, visibility, data, schema_version)
  select v_new_id, b.campaign_id, b.type, b.position, b.visibility, b.data, b.schema_version
  from public.session_blocks b
  where b.session_id = p_session_id;

  return v_new_id;
end;
$$;

-- --- Imagem do Quadro no mapa ----------------------------------------------------------------------
create function private.can_read_board_map_image(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.session_maps m
    where split_part(p_name, '/', 1) = 'campaigns'
      and split_part(p_name, '/', 3) = 'boards'
      and m.campaign_id = private.try_uuid(split_part(p_name, '/', 2))
      and m.is_active
      and m.images @> jsonb_build_array(jsonb_build_object('path', p_name))
      and private.is_campaign_member(m.campaign_id)
  );
$$;
revoke all on function private.can_read_board_map_image(text) from public;
grant execute on function private.can_read_board_map_image(text) to authenticated, service_role;
create policy "Quadro: jogador vê a imagem que é o mapa ativo"
  on storage.objects for select to authenticated
  using (bucket_id = 'campaign-media' and private.can_read_board_map_image(name));

-- --- Música da mesa --------------------------------------------------------------------------------
-- A conexão é de cada conta. O servidor do site cifra os tokens antes de gravar.
create table public.spotify_accounts (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  sealed text not null check (char_length(sealed) between 20 and 8000),
  -- Última resposta do Spotify: 'ok', 'sem_premium', 'sem_aparelho' ou 'reconectar'.
  status text not null default 'ok' check (status in ('ok', 'sem_premium', 'sem_aparelho', 'reconectar')),
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.spotify_accounts is
  'Conexão de cada conta com o Spotify. `sealed` é cifrado pelo servidor; só o dono lê a própria linha.';
create trigger spotify_accounts_set_updated_at
  before update on public.spotify_accounts
  for each row execute function private.set_updated_at();
alter table public.spotify_accounts enable row level security;
create policy "Spotify: só o dono" on public.spotify_accounts for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
revoke all on table public.spotify_accounts from anon, authenticated;
grant select, delete on table public.spotify_accounts to authenticated;
grant insert (user_id, sealed, status, connected_at), update (sealed, status, connected_at)
  on table public.spotify_accounts to authenticated;
grant all on table public.spotify_accounts to service_role;

create table public.campaign_music (
  campaign_id uuid primary key references public.campaigns (id) on delete cascade,
  run_id uuid not null default gen_random_uuid(),
  session_id uuid references public.sessions (id) on delete set null,
  track_id text not null check (track_id ~ '^[A-Za-z0-9]{22}$'),
  title text not null check (char_length(title) between 1 and 300),
  artist text not null default '' check (char_length(artist) <= 300),
  cover_url text check (cover_url ~ '^https://[a-z0-9.-]+\.(scdn\.co|spotifycdn\.com)/' and char_length(cover_url) <= 500),
  duration_ms integer not null check (duration_ms between 1 and 86400000),
  state text not null check (state in ('tocando', 'pausada', 'parada')),
  -- Posição em `since`; tocando, a de agora é position_ms + (now - since).
  position_ms integer not null default 0 check (position_ms >= 0),
  since timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.campaign_music is
  'Faixa do Spotify tocando na mesa. Só muda pelas funções do mestre; cada um toca na própria conta.';
alter table public.campaign_music enable row level security;
create policy "Música: participantes leem" on public.campaign_music for select to authenticated
  using (private.is_campaign_member(campaign_id));
revoke all on table public.campaign_music from anon, authenticated;
grant select on table public.campaign_music to authenticated;
grant all on table public.campaign_music to service_role;

create function public.play_music(
  p_campaign_id uuid, p_session_id uuid, p_track_id text, p_title text, p_artist text,
  p_cover_url text, p_duration_ms integer, p_position_ms integer default 0
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run uuid := gen_random_uuid();
begin
  if not private.can_manage_campaign(p_campaign_id) then
    raise exception 'Só o mestre da campanha toca música para a mesa.' using errcode = '42501';
  end if;
  if p_session_id is not null and not exists (
    select 1 from public.sessions s where s.id = p_session_id and s.campaign_id = p_campaign_id
  ) then
    raise exception 'A sessão não é desta campanha.' using errcode = '22023';
  end if;
  insert into public.campaign_music as m
    (campaign_id, run_id, session_id, track_id, title, artist, cover_url, duration_ms, state,
     position_ms, since, updated_at)
  -- Um segundo e meio de folga para o aviso chegar a todos antes de a contagem começar.
  values (p_campaign_id, v_run, p_session_id, p_track_id, p_title, coalesce(p_artist, ''), p_cover_url,
    p_duration_ms, 'tocando', least(greatest(coalesce(p_position_ms, 0), 0), p_duration_ms),
    now() + interval '1.5 seconds', now())
  on conflict (campaign_id) do update
    set run_id = excluded.run_id, session_id = excluded.session_id, track_id = excluded.track_id,
      title = excluded.title, artist = excluded.artist, cover_url = excluded.cover_url,
      duration_ms = excluded.duration_ms, state = excluded.state, position_ms = excluded.position_ms,
      since = excluded.since, updated_at = now();
  return v_run;
end;
$$;

create function public.control_music(p_campaign_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.can_manage_campaign(p_campaign_id) then
    raise exception 'Só o mestre da campanha controla a música da mesa.' using errcode = '42501';
  end if;
  if p_action not in ('pausar', 'retomar', 'parar') then
    raise exception 'Use pausar, retomar ou parar.' using errcode = '22023';
  end if;
  update public.campaign_music m
  set state = case p_action
      when 'pausar' then 'pausada' when 'retomar' then 'tocando' else 'parada' end,
    position_ms = case when m.state = 'tocando'
      then least(m.duration_ms, greatest(0,
        m.position_ms + (extract(epoch from now() - m.since) * 1000)::bigint))
      else m.position_ms end,
    since = now() + case when p_action = 'retomar' then interval '1.5 seconds' else interval '0' end,
    updated_at = now()
  where m.campaign_id = p_campaign_id and m.state <> 'parada'
    and not (p_action = 'pausar' and m.state = 'pausada')
    and not (p_action = 'retomar' and m.state = 'tocando');
end;
$$;

-- Estado de agora com a hora do banco (os relógios dos aparelhos não batem entre si).
create function public.current_music(p_campaign_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'run_id', m.run_id,
    'session_id', m.session_id,
    'track_id', m.track_id,
    'title', m.title,
    'artist', m.artist,
    'cover_url', m.cover_url,
    'duration_ms', m.duration_ms,
    'state', m.state,
    'position_ms', case when m.state = 'tocando'
      then m.position_ms + (extract(epoch from now() - m.since) * 1000)::bigint else m.position_ms end
  )
  from public.campaign_music m
  where m.campaign_id = p_campaign_id
    and m.state <> 'parada'
    and private.is_campaign_member(p_campaign_id)
    -- A faixa que já acabou não fica "tocando" para sempre.
    and (m.state = 'pausada'
      or m.position_ms + extract(epoch from now() - m.since) * 1000 < m.duration_ms)
    and m.updated_at > now() - interval '12 hours';
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.play_music(uuid, uuid, text, text, text, text, integer, integer)',
    'public.control_music(uuid, text)', 'public.current_music(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.campaign_music;
  end if;
end;
$$;

-- --- API do Muse -----------------------------------------------------------------------------------
create or replace function public.api_scope_for(p_method text, p_path text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  target text := lower(regexp_replace(coalesce(p_path, ''), '^/+', ''));
  obj text;
  is_write boolean := upper(coalesce(p_method, '')) not in ('GET', 'HEAD');
begin
  if target like 'rpc/%' then
    obj := substr(target, 5);
    return case
      -- Registro e idempotência servem a qualquer chave ('' = sem permissão específica).
      when obj in ('api_audit_log', 'api_idem_get', 'api_idem_put') then ''
      when obj in ('get_invite_preview', 'creature_revealed_stats', 'list_party_faces',
                    'list_character_token_images', 'list_creature_token_images',
                    'campaign_session_state', 'campaign_session_in_progress',
                    'purge_expired_call_transcripts', 'session_transcript_expired',
                    'api_image_read_permit', 'video_storage_usage',
                    'list_vehicle_recipients', 'api_file_read_permit', 'current_music') then 'ler'
      when obj in ('api_image_upload_permit') then 'imagens'
      when obj in ('revoke_campaign_invite') then 'campanhas'
      when obj in ('reorder_session_blocks', 'duplicate_session',
                    'adjust_session_entity_hp', 'tick_session_entity_conditions',
                    'list_video_trash', 'clear_video_trash',
                    'api_file_upload_permit', 'api_file_delete_permit',
                    'play_music', 'control_music') then 'sessoes'
      when obj in ('set_character_npc_state') then 'biblioteca'
      when obj in ('create_character', 'set_character_npc_campaign', 'set_character_npc_listed',
                    'set_character_campaign', 'set_character_campaign_with_answers',
                    'adjust_character_resource', 'tick_character_conditions',
                    'transfer_vehicle', 'apply_body_transfer', 'revert_body_transfer')
        then 'personagens'
      else null
    end;
  end if;
  obj := split_part(target, '/', 1);
  -- A conexão com o Spotify não sai por chave nenhuma, nem para ler.
  if obj = 'spotify_accounts' then
    return null;
  end if;
  if obj like 'api\_%' or obj in ('profiles', 'push_tokens', 'notifications') then
    return case when is_write then null else 'ler' end;
  end if;
  if not is_write then
    return 'ler';
  end if;
  return case
    when obj in ('campaigns', 'campaign_invites', 'campaign_notes') then 'campanhas'
    when obj in ('sessions', 'session_blocks', 'session_block_branches', 'campaign_boards',
                 'campaign_handouts', 'campaign_videos', 'session_cast',
                 'session_entities', 'encounters', 'encounter_combatants') then 'sessoes'
    when obj in ('creatures', 'creature_gm_data', 'library_folders', 'library_entries')
      then 'biblioteca'
    when obj in ('session_maps', 'map_tokens', 'session_map_secrets') then 'mapas'
    when obj in ('characters', 'character_resources', 'character_items', 'character_abilities',
                 'character_conditions')
      then 'personagens'
    else null
  end;
end;
$$;
