-- =============================================================================
-- Rodada seguinte de 21/12/2026: o que as telas novas guardam no banco.
--
--   1. Bloco de fala (`speech`) no roteiro.
--   2. Botões de ramificação dos blocos do roteiro, em tabela só do mestre: o rótulo ("perderam")
--      é segredo dele e não pode ir junto quando o bloco é liberado. Nos quadros, que só o mestre
--      lê, os botões ficam no próprio bloco (`campaign_boards.items`).
--   3. Biblioteca: grupos de NPCs/inimigos, pastas da aba Personalizada, marcador de morto/arquivado
--      e troca NPC <-> inimigo em ficha completa.
--   4. Vídeos do mestre (o arquivo mora no Cloudflare R2; aqui só o registro) e a cutscene em curso.
-- =============================================================================

-- --- 1. Bloco de fala -------------------------------------------------------------------------
alter type public.session_block_type add value if not exists 'speech';

create or replace function private.is_valid_block_data(p_type public.session_block_type, p_data jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    return false;
  end if;

  case p_type::text
    when 'paragraph', 'heading', 'subheading', 'gm_note' then
      v_ok := jsonb_typeof(p_data -> 'text') = 'string';
    when 'speech' then
      v_ok := jsonb_typeof(p_data -> 'text') = 'string'
        and jsonb_typeof(p_data -> 'speaker') = 'string'
        and char_length(p_data ->> 'speaker') <= 120
        and p_data ->> 'color' in ('amber', 'violet', 'sky', 'emerald', 'rose', 'slate');
    when 'callout' then
      v_ok := jsonb_typeof(p_data -> 'text') = 'string'
        and p_data ->> 'tone' in ('lore', 'info', 'warning', 'danger')
        and jsonb_typeof(p_data -> 'title') in ('string', 'null');
    when 'image' then
      v_ok := jsonb_typeof(p_data -> 'path') = 'string'
        and jsonb_typeof(p_data -> 'alt') = 'string'
        and jsonb_typeof(p_data -> 'caption') in ('string', 'null');
    when 'divider' then
      v_ok := p_data = '{}'::jsonb;
    when 'list' then
      v_ok := p_data ->> 'style' in ('bulleted', 'numbered')
        and jsonb_typeof(p_data -> 'items') = 'array'
        and jsonb_array_length(p_data -> 'items') <= 200
        and not exists (
          select 1 from jsonb_array_elements(p_data -> 'items') e where jsonb_typeof(e) <> 'string'
        );
    when 'checklist' then
      v_ok := jsonb_typeof(p_data -> 'items') = 'array'
        and jsonb_array_length(p_data -> 'items') <= 200
        and not exists (
          select 1 from jsonb_array_elements(p_data -> 'items') e
          where jsonb_typeof(e -> 'id') is distinct from 'string'
             or jsonb_typeof(e -> 'text') is distinct from 'string'
             or jsonb_typeof(e -> 'checked') is distinct from 'boolean'
        );
    when 'npc_ref', 'monster_ref' then
      v_ok := jsonb_typeof(p_data -> 'creatureId') = 'string'
        and (p_data ->> 'creatureId' = '' or private.try_uuid(p_data ->> 'creatureId') is not null)
        and jsonb_typeof(p_data -> 'note') in ('string', 'null');
    when 'character_ref' then
      v_ok := jsonb_typeof(p_data -> 'characterId') = 'string'
        and (p_data ->> 'characterId' = '' or private.try_uuid(p_data ->> 'characterId') is not null)
        and jsonb_typeof(p_data -> 'note') in ('string', 'null');
    when 'content_ref' then
      v_ok := p_data ->> 'kind' in ('session', 'note')
        and jsonb_typeof(p_data -> 'targetId') = 'string'
        and (p_data ->> 'targetId' = '' or private.try_uuid(p_data ->> 'targetId') is not null)
        and jsonb_typeof(p_data -> 'note') in ('string', 'null');
    when 'check' then
      v_ok := jsonb_typeof(p_data -> 'skill') = 'string'
        and char_length(p_data ->> 'skill') <= 80
        and (jsonb_typeof(p_data -> 'dc') = 'null'
          or (jsonb_typeof(p_data -> 'dc') = 'number' and (p_data ->> 'dc')::numeric between 0 and 100))
        and (jsonb_typeof(p_data -> 'expression') = 'null'
          or (jsonb_typeof(p_data -> 'expression') = 'string' and char_length(p_data ->> 'expression') <= 60))
        and jsonb_typeof(p_data -> 'result') = 'string'
        and not (p_data ? 'note');
    else
      v_ok := false;
  end case;

  return coalesce(v_ok, false);
end;
$$;

-- --- 2. Ramificações do roteiro ----------------------------------------------------------------
create table public.session_block_branches (
  block_id uuid primary key references public.session_blocks (id) on delete cascade,
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  -- [{ id, label, target }]: `target` é o destino ("bloco:<id>" ou "quadro:<id>:<item>").
  buttons jsonb not null default '[]'::jsonb
    check (jsonb_typeof(buttons) = 'array' and jsonb_array_length(buttons) <= 12
      and pg_column_size(buttons) <= 16384),
  updated_at timestamptz not null default now()
);
comment on table public.session_block_branches is
  'Botões de ramificação dos blocos do roteiro (navegação do mestre). Jogadores nunca leem.';

create function private.session_block_branches_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.session_blocks b
    where b.id = new.block_id and b.campaign_id = new.campaign_id
  ) then
    raise exception 'O bloco não é desta campanha.' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.session_block_branches_check() from public;
create trigger session_block_branches_check
  before insert or update on public.session_block_branches
  for each row execute function private.session_block_branches_check();

alter table public.session_block_branches enable row level security;
create policy "Ramificações: mestre lê"
  on public.session_block_branches for select to authenticated
  using (private.is_campaign_gm(campaign_id));
create policy "Ramificações: mestre cria"
  on public.session_block_branches for insert to authenticated
  with check (private.can_manage_campaign(campaign_id));
create policy "Ramificações: mestre altera"
  on public.session_block_branches for update to authenticated
  using (private.can_manage_campaign(campaign_id))
  with check (private.can_manage_campaign(campaign_id));
create policy "Ramificações: mestre remove"
  on public.session_block_branches for delete to authenticated
  using (private.can_manage_campaign(campaign_id));
revoke all on table public.session_block_branches from anon, authenticated;
grant select, delete on table public.session_block_branches to authenticated;
grant insert (block_id, campaign_id, buttons), update (block_id, campaign_id, buttons)
  on table public.session_block_branches to authenticated;
grant all on table public.session_block_branches to service_role;

-- Fala de NPC liberada do quadro: a Revelação guarda a cor e o jogador a vê como balão.
alter table public.campaign_handouts
  add column speech_color text
    check (speech_color in ('amber', 'violet', 'sky', 'emerald', 'rose', 'slate'));
grant insert (speech_color), update (speech_color) on table public.campaign_handouts to authenticated;

-- --- 3. Biblioteca ------------------------------------------------------------------------------
-- O "morto/arquivado" da ficha básica fica com os dados do mestre: jogador não descobre por aqui.
alter table public.creature_gm_data add column archived_at timestamptz;
grant update (archived_at) on table public.creature_gm_data to authenticated;

alter table public.characters
  add column npc_kind text not null default 'npc' check (npc_kind in ('npc', 'monster')),
  add column npc_archived_at timestamptz;
comment on column public.characters.npc_kind is
  'NPC de ficha completa: aparece como NPC ou como inimigo na Biblioteca. Só muda onde é listado.';
comment on column public.characters.npc_archived_at is
  'NPC de ficha completa morto/arquivado pelo mestre (reversível; a ficha continua inteira).';

create function public.set_character_npc_state(
  p_character_id uuid,
  p_kind text default null,
  p_archived boolean default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_campaign uuid;
begin
  if p_kind is not null and p_kind not in ('npc', 'monster') then
    raise exception 'O tipo é npc ou monster.' using errcode = '22023';
  end if;
  update public.characters c
  set npc_kind = coalesce(p_kind, c.npc_kind),
    npc_archived_at = case
      when p_archived is null then c.npc_archived_at
      when p_archived then coalesce(c.npc_archived_at, now())
      else null
    end
  where c.id = p_character_id
    and c.owner_id = (select auth.uid())
    and c.npc_campaign_id is not null
    and private.can_manage_campaign(c.npc_campaign_id)
  returning c.npc_campaign_id into v_campaign;
  if v_campaign is null then
    raise exception 'Só o mestre dono da ficha de NPC pode mudar isso.' using errcode = '42501';
  end if;
  -- O cartão público acompanha o tipo.
  if p_kind is not null then
    update public.creatures set kind = p_kind::public.creature_kind
    where npc_character_id = p_character_id and campaign_id = v_campaign
      and kind::text <> p_kind;
  end if;
end;
$$;
revoke all on function public.set_character_npc_state(uuid, text, boolean) from public, anon;
grant execute on function public.set_character_npc_state(uuid, text, boolean)
  to authenticated, service_role;

-- Grupos (NPCs e inimigos) e pastas da aba Personalizada. Só mestres leem.
create table public.library_folders (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  kind text not null check (kind in ('grupo', 'pasta')),
  name text not null check (char_length(btrim(name)) between 1 and 80 and private.is_single_line(name)),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (id, campaign_id)
);
comment on table public.library_folders is
  'Organização da Biblioteca pelo mestre: grupo de NPCs/inimigos ou pasta livre (Personalizada).';
create index library_folders_campaign_idx on public.library_folders (campaign_id, kind, sort_order);

create table public.library_entries (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid not null,
  campaign_id uuid not null,
  creature_id uuid references public.creatures (id) on delete cascade,
  character_id uuid references public.characters (id) on delete cascade,
  item_id uuid references public.campaign_items (id) on delete cascade,
  map_id uuid references public.session_maps (id) on delete cascade,
  -- Imagem solta (caminho em `campaign-media`); sem nenhuma referência, é uma anotação ou link.
  image_path text check (image_path is null or image_path ~ '^campaigns/[0-9a-f-]{36}/[A-Za-z0-9_./-]{1,240}$'),
  title text not null default '' check (char_length(title) <= 160 and private.is_single_line(title)),
  body text not null default '' check (char_length(body) <= 4000 and private.is_clean_text(body)),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (folder_id, campaign_id)
    references public.library_folders (id, campaign_id) on delete cascade,
  constraint library_entries_one_ref check (
    num_nonnulls(creature_id, character_id, item_id, map_id, image_path) = 1
    or (num_nonnulls(creature_id, character_id, item_id, map_id, image_path) = 0
      and char_length(btrim(title)) > 0)
  )
);
comment on table public.library_entries is
  'O que está em cada grupo ou pasta da Biblioteca: ficha, item, mapa, imagem ou anotação.';
create index library_entries_folder_idx on public.library_entries (folder_id, sort_order);
create index library_entries_campaign_idx on public.library_entries (campaign_id);
create unique index library_entries_creature_key on public.library_entries (folder_id, creature_id)
  where creature_id is not null;
create unique index library_entries_character_key on public.library_entries (folder_id, character_id)
  where character_id is not null;
create unique index library_entries_item_key on public.library_entries (folder_id, item_id)
  where item_id is not null;
create unique index library_entries_map_key on public.library_entries (folder_id, map_id)
  where map_id is not null;

create function private.library_entries_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
begin
  select f.kind into v_kind from public.library_folders f
  where f.id = new.folder_id and f.campaign_id = new.campaign_id;
  if v_kind is null then
    raise exception 'A pasta não é desta campanha.' using errcode = '23514';
  end if;
  if (new.creature_id is not null and not exists (
      select 1 from public.creatures c where c.id = new.creature_id and c.campaign_id = new.campaign_id))
    or (new.character_id is not null and not exists (
      select 1 from public.characters c
      where c.id = new.character_id
        and (c.npc_campaign_id = new.campaign_id or c.campaign_id = new.campaign_id)))
    or (new.item_id is not null and not exists (
      select 1 from public.campaign_items i where i.id = new.item_id and i.campaign_id = new.campaign_id))
    or (new.map_id is not null and not exists (
      select 1 from public.session_maps m where m.id = new.map_id and m.campaign_id = new.campaign_id))
    or (new.image_path is not null
      and new.image_path not like 'campaigns/' || new.campaign_id::text || '/%')
  then
    raise exception 'O que você quer guardar não é desta campanha.' using errcode = '23514';
  end if;
  if v_kind = 'grupo' then
    if num_nonnulls(new.creature_id, new.character_id) <> 1 then
      raise exception 'Grupo recebe só NPCs e inimigos. Use uma pasta Personalizada para o resto.'
        using errcode = '23514';
    end if;
    -- Cada ficha fica em um grupo só: entrar em outro tira do anterior.
    delete from public.library_entries e
    using public.library_folders f
    where f.id = e.folder_id and f.kind = 'grupo' and e.campaign_id = new.campaign_id
      and e.id <> new.id and e.folder_id <> new.folder_id
      and (e.creature_id = new.creature_id or e.character_id = new.character_id);
  end if;
  if tg_op = 'INSERT' and (
    select count(*) from public.library_entries e where e.campaign_id = new.campaign_id
  ) >= 3000 then
    raise exception 'A Biblioteca chegou ao limite de itens organizados.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.library_entries_check() from public;
create trigger library_entries_check
  before insert or update on public.library_entries
  for each row execute function private.library_entries_check();

create function private.library_folders_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.library_folders f where f.campaign_id = new.campaign_id) >= 200 then
    raise exception 'A campanha chegou ao limite de 200 pastas e grupos.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.library_folders_limit() from public;
create trigger library_folders_limit
  before insert on public.library_folders
  for each row execute function private.library_folders_limit();

alter table public.library_folders enable row level security;
alter table public.library_entries enable row level security;
create policy "Pastas: mestre lê" on public.library_folders for select to authenticated
  using (private.is_campaign_gm(campaign_id));
create policy "Pastas: mestre cria" on public.library_folders for insert to authenticated
  with check (private.can_manage_campaign(campaign_id));
create policy "Pastas: mestre altera" on public.library_folders for update to authenticated
  using (private.can_manage_campaign(campaign_id))
  with check (private.can_manage_campaign(campaign_id));
create policy "Pastas: mestre apaga" on public.library_folders for delete to authenticated
  using (private.can_manage_campaign(campaign_id));
create policy "Itens das pastas: mestre lê" on public.library_entries for select to authenticated
  using (private.is_campaign_gm(campaign_id));
create policy "Itens das pastas: mestre cria" on public.library_entries for insert to authenticated
  with check (private.can_manage_campaign(campaign_id));
create policy "Itens das pastas: mestre altera" on public.library_entries for update to authenticated
  using (private.can_manage_campaign(campaign_id))
  with check (private.can_manage_campaign(campaign_id));
create policy "Itens das pastas: mestre tira" on public.library_entries for delete to authenticated
  using (private.can_manage_campaign(campaign_id));
revoke all on table public.library_folders, public.library_entries from anon, authenticated;
grant select, delete on table public.library_folders, public.library_entries to authenticated;
grant insert (campaign_id, kind, name, sort_order), update (name, sort_order)
  on table public.library_folders to authenticated;
grant insert (folder_id, campaign_id, creature_id, character_id, item_id, map_id, image_path,
    title, body, sort_order),
  update (folder_id, title, body, sort_order)
  on table public.library_entries to authenticated;
grant all on table public.library_folders, public.library_entries to service_role;

-- --- 4. Vídeos e cutscene -----------------------------------------------------------------------
create table public.campaign_videos (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  session_id uuid references public.sessions (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 120 and private.is_single_line(name)),
  -- Chave no R2, escolhida pelo banco: quem envia não aponta para o arquivo de outra campanha.
  object_key text not null unique,
  content_type text not null check (content_type in ('video/mp4', 'video/webm')),
  size_bytes bigint not null check (size_bytes between 1 and 524288000),
  duration_seconds real check (duration_seconds is null or duration_seconds between 0 and 86400),
  -- Miniatura pequena (data URL) feita no navegador do mestre.
  thumbnail text check (thumbnail is null
    or (char_length(thumbnail) <= 80000 and thumbnail like 'data:image/%')),
  status text not null default 'enviando' check (status in ('enviando', 'pronto')),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
comment on table public.campaign_videos is
  'Vídeos (cutscenes) do mestre. O arquivo mora no bucket privado do Cloudflare R2.';
create index campaign_videos_campaign_idx on public.campaign_videos (campaign_id, created_at);

create function private.campaign_videos_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.session_id is not null and not exists (
    select 1 from public.sessions s where s.id = new.session_id and s.campaign_id = new.campaign_id
  ) then
    raise exception 'A sessão não é desta campanha.' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then
    new.object_key := 'campanhas/' || new.campaign_id || '/' || new.id
      || case when new.content_type = 'video/webm' then '.webm' else '.mp4' end;
    perform pg_advisory_xact_lock(hashtextextended('codexveil:videos', 0));
    -- O plano grátis do R2 tem 10 GB para tudo: para antes de encher.
    if (select coalesce(sum(v.size_bytes), 0) from public.campaign_videos v) + new.size_bytes
      > 10200547328 then
      raise exception 'O espaço de vídeo do Codexveil (10 GB) está cheio. Apague um vídeo que não usa mais.'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.campaign_videos_check() from public;
create trigger campaign_videos_check
  before insert or update on public.campaign_videos
  for each row execute function private.campaign_videos_check();

-- Objetos a apagar do R2 (o banco não fala com ele): vídeo, campanha ou conta apagada.
create table private.video_trash (
  object_key text primary key,
  requested_by uuid,
  created_at timestamptz not null default now()
);
alter table private.video_trash enable row level security;
revoke all on table private.video_trash from public, anon, authenticated;

create function private.campaign_videos_after_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.video_trash (object_key, requested_by) values (old.object_key, auth.uid())
  on conflict (object_key) do nothing;
  return old;
end;
$$;
revoke all on function private.campaign_videos_after_delete() from public;
create trigger campaign_videos_after_delete
  after delete on public.campaign_videos
  for each row execute function private.campaign_videos_after_delete();

-- O servidor do site pega o que esta pessoa acabou de apagar (e o que sobrou de mais de um dia),
-- apaga no R2 e confirma.
create function public.list_video_trash()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select t.object_key from private.video_trash t
  where (select auth.uid()) is not null
    and (t.requested_by = (select auth.uid()) or t.created_at < now() - interval '1 day')
  order by t.created_at
  limit 50;
$$;

create function public.clear_video_trash(p_keys text[])
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.video_trash t
  where t.object_key = any (p_keys)
    and (t.requested_by = (select auth.uid()) or t.created_at < now() - interval '1 day');
$$;

-- Quanto os vídeos ocupam (campanha e total do projeto), para o mestre ver antes de enviar.
create function public.video_storage_usage(p_campaign_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when private.is_campaign_gm(p_campaign_id) then jsonb_build_object(
    'campaign', coalesce(sum(v.size_bytes) filter (where v.campaign_id = p_campaign_id), 0),
    'total', coalesce(sum(v.size_bytes), 0)
  ) end
  from public.campaign_videos v;
$$;

alter table public.campaign_videos enable row level security;
create policy "Vídeos: mestre lê" on public.campaign_videos for select to authenticated
  using (private.is_campaign_gm(campaign_id));
create policy "Vídeos: mestre envia" on public.campaign_videos for insert to authenticated
  with check (private.can_manage_campaign(campaign_id));
create policy "Vídeos: mestre altera" on public.campaign_videos for update to authenticated
  using (private.can_manage_campaign(campaign_id))
  with check (private.can_manage_campaign(campaign_id));
create policy "Vídeos: mestre apaga" on public.campaign_videos for delete to authenticated
  using (private.can_manage_campaign(campaign_id));
revoke all on table public.campaign_videos from anon, authenticated;
grant select, delete on table public.campaign_videos to authenticated;
grant insert (campaign_id, session_id, name, content_type, size_bytes)
  on table public.campaign_videos to authenticated;
grant update (session_id, name, duration_seconds, thumbnail, status)
  on table public.campaign_videos to authenticated;
grant all on table public.campaign_videos to service_role;

-- A cutscene em curso: uma linha por campanha. Todos os participantes leem (é o disparo).
create table public.campaign_cutscenes (
  campaign_id uuid primary key references public.campaigns (id) on delete cascade,
  run_id uuid not null default gen_random_uuid(),
  video_id uuid references public.campaign_videos (id) on delete set null,
  state text not null check (state in ('tocando', 'pausada', 'encerrada')),
  -- Posição do vídeo em `since`; tocando, a posição de agora é position + (now - since).
  position_seconds double precision not null default 0 check (position_seconds >= 0),
  since timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.campaign_cutscenes is
  'Cutscene tocando agora em cada campanha. Só muda pelas funções do mestre.';
alter table public.campaign_cutscenes enable row level security;
create policy "Cutscene: participantes leem" on public.campaign_cutscenes for select to authenticated
  using (private.is_campaign_member(campaign_id));
revoke all on table public.campaign_cutscenes from anon, authenticated;
grant select on table public.campaign_cutscenes to authenticated;
grant all on table public.campaign_cutscenes to service_role;

create function public.play_cutscene(p_video_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_video public.campaign_videos;
  v_run uuid := gen_random_uuid();
begin
  select * into v_video from public.campaign_videos v where v.id = p_video_id;
  if not found or not private.can_manage_campaign(v_video.campaign_id) then
    raise exception 'Só o mestre da campanha toca uma cutscene.' using errcode = '42501';
  end if;
  if v_video.status <> 'pronto' then
    raise exception 'O envio deste vídeo ainda não terminou.' using errcode = '22023';
  end if;
  insert into public.campaign_cutscenes as c
    (campaign_id, run_id, video_id, state, position_seconds, since, updated_at)
  -- Dois segundos de folga para o vídeo carregar em todo mundo antes de andar.
  values (v_video.campaign_id, v_run, v_video.id, 'tocando', 0, now() + interval '2 seconds', now())
  on conflict (campaign_id) do update
    set run_id = excluded.run_id, video_id = excluded.video_id, state = excluded.state,
      position_seconds = 0, since = excluded.since, updated_at = now();
  return v_run;
end;
$$;

create function public.control_cutscene(p_campaign_id uuid, p_run_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_campaign_gm(p_campaign_id) then
    raise exception 'Só o mestre da campanha controla a cutscene.' using errcode = '42501';
  end if;
  if p_action not in ('pausar', 'retomar', 'encerrar') then
    raise exception 'Use pausar, retomar ou encerrar.' using errcode = '22023';
  end if;
  update public.campaign_cutscenes c
  set state = case p_action
      when 'pausar' then 'pausada' when 'retomar' then 'tocando' else 'encerrada' end,
    position_seconds = case when c.state = 'tocando'
      then greatest(0, c.position_seconds + extract(epoch from now() - c.since))
      else c.position_seconds end,
    since = now(),
    updated_at = now()
  where c.campaign_id = p_campaign_id and c.run_id = p_run_id and c.state <> 'encerrada'
    and not (p_action = 'pausar' and c.state = 'pausada')
    and not (p_action = 'retomar' and c.state = 'tocando');
end;
$$;

-- Estado de agora com a hora do banco (os relógios dos aparelhos não batem entre si).
create function public.current_cutscene(p_campaign_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'run_id', c.run_id,
    'state', c.state,
    'position', case when c.state = 'tocando'
      then c.position_seconds + extract(epoch from now() - c.since) else c.position_seconds end,
    'duration', v.duration_seconds,
    'content_type', v.content_type,
    'object_key', v.object_key
  )
  from public.campaign_cutscenes c
  join public.campaign_videos v on v.id = c.video_id
  where c.campaign_id = p_campaign_id
    and c.state <> 'encerrada'
    and private.is_campaign_member(p_campaign_id)
    -- Mestre que fechou o navegador não deixa a cutscene "tocando" para sempre.
    and (c.state = 'pausada' or v.duration_seconds is null
      or c.position_seconds + extract(epoch from now() - c.since) < v.duration_seconds + 3)
    and c.updated_at > now() - interval '12 hours';
$$;

do $$
declare
  f text;
begin
  foreach f in array array['public.list_video_trash()', 'public.clear_video_trash(text[])',
    'public.video_storage_usage(uuid)', 'public.play_cutscene(uuid)',
    'public.control_cutscene(uuid, uuid, text)', 'public.current_cutscene(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.campaign_cutscenes;
  end if;
end;
$$;

-- --- API do Muse: permissões das tabelas e funções novas ----------------------------------------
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
                    'api_image_read_permit', 'video_storage_usage') then 'ler'
      when obj in ('api_image_upload_permit') then 'imagens'
      when obj in ('revoke_campaign_invite') then 'campanhas'
      when obj in ('reorder_session_blocks', 'duplicate_session',
                    'adjust_session_entity_hp', 'tick_session_entity_conditions',
                    'list_video_trash', 'clear_video_trash') then 'sessoes'
      when obj in ('set_character_npc_state') then 'biblioteca'
      when obj in ('create_character', 'set_character_npc_campaign', 'set_character_npc_listed',
                    'set_character_campaign', 'set_character_campaign_with_answers',
                    'adjust_character_resource', 'tick_character_conditions')
        then 'personagens'
      else null
    end;
  end if;
  obj := split_part(target, '/', 1);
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

-- A limpeza de arquivos órfãos não pode levar as imagens guardadas nas pastas da Biblioteca.
create or replace function public.list_orphan_media(p_min_age_hours integer default 24, p_limit integer default 1000)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  with referenced(path) as (
    select cover_path from public.campaigns where cover_path is not null
    union select portrait_path from public.characters where portrait_path is not null
    union select token_path from public.characters where token_path is not null
    union select image_path from public.creatures where image_path is not null
    union select cover_path from public.sessions where cover_path is not null
    union select data ->> 'path' from public.session_blocks where type = 'image' and data ->> 'path' <> ''
    union select image_path from public.session_maps where image_path is not null
    union select layer.value ->> 'path'
      from public.session_maps m, jsonb_array_elements(m.images) as layer(value)
    union select image_path from public.map_tokens where image_path is not null
    union select image_path from public.campaign_notes where image_path is not null
    union select image_path from public.tavern_messages where image_path is not null
    union select item.value ->> 'path'
      from public.campaign_boards b, jsonb_array_elements(b.items) as item(value)
      where item.value ->> 'type' = 'image'
    union select preferences -> 'dice' ->> 'image' from public.profiles
      where preferences -> 'dice' ->> 'image' is not null
    union select image_path from public.user_dice where image_path is not null
    union select image_path from public.session_highlights where image_path is not null
    union select image_path from public.campaign_handouts where image_path is not null
    union select image_path from public.library_entries where image_path is not null
    union select art.value from public.profiles p, jsonb_each_text(p.preferences -> 'auraArt') as art(key, value)
      where jsonb_typeof(p.preferences -> 'auraArt') = 'object'
    union select snd.value from public.profiles p, jsonb_each_text(p.preferences -> 'auraSound') as snd(key, value)
      where jsonb_typeof(p.preferences -> 'auraSound') = 'object'
  )
  select o.name
  from storage.objects o
  where o.bucket_id = 'campaign-media'
    and o.created_at < now() - make_interval(hours => greatest(p_min_age_hours, 1))
    and not exists (select 1 from referenced r where r.path = o.name)
  order by o.created_at
  limit least(greatest(p_limit, 1), 1000);
$$;

-- --- Tomo lê os livros importados ---------------------------------------------------------------
-- Busca de texto nas entradas dos livros. Roda com a permissão de quem pergunta (o RLS de
-- `book_entries` decide o que existe para a pessoa); `p_kinds` tira o que é só do mestre. Sem índice:
-- são poucos livros por mesa e a busca lê só os deles.
create function public.search_book_entries(
  p_pack_ids uuid[],
  p_kinds text[],
  p_question text,
  p_limit integer default 6
)
returns table (pack_id uuid, kind text, name text, data jsonb, score real)
language sql
stable
security invoker
set search_path = ''
as $$
  with words as (
    -- Sem acento dos dois lados: "lesao" e "lesão" são a mesma busca. Uma palavra já basta (OU).
    select nullif(array_to_string(tsvector_to_array(to_tsvector('pg_catalog.portuguese',
      regexp_replace(
        translate(lower(left(p_question, 600)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'),
        '[^a-z0-9]+', ' ', 'g'))), ' | '), '')::tsquery as query
  ),
  found as (
    select e.pack_id, e.kind, e.name, e.data,
      ts_rank(
        setweight(to_tsvector('pg_catalog.portuguese',
          translate(lower(e.name), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')), 'A')
        || to_tsvector('pg_catalog.portuguese',
          translate(lower(left(e.data::text, 200000)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')),
        w.query, 1) as score
    from public.book_entries e cross join words w
    where w.query is not null and e.pack_id = any (p_pack_ids) and e.kind = any (p_kinds)
  )
  select f.pack_id, f.kind, f.name, f.data, f.score
  from found f
  where f.score > 0
  order by f.score desc, f.name
  limit least(greatest(coalesce(p_limit, 6), 1), 20);
$$;
revoke all on function public.search_book_entries(uuid[], text[], text, integer) from public, anon;
grant execute on function public.search_book_entries(uuid[], text[], text, integer)
  to authenticated, service_role;
