-- =============================================================================
-- Rodada da noite de 21/12/2026: Cyberpunk RED (corpo e veículos), Biblioteca e anotações do mestre.
--
--   1. Anotações "Só mestre": lore e segredos que os mestres da campanha leem; o jogador não recebe
--      nem o título.
--   2. Subgrupos e subpastas na Biblioteca (um nível).
--   3. Ficha: campos novos (`vehicles`, `vessel`) sobrevivem a quem grava sem conhecê-los, e só o
--      mestre muda o corpo projetado.
--   4. Transferência de corpo, com a ficha de antes guardada para desfazer.
--   5. Transferência de veículo entre fichas, sem mexer em dinheiro, e a leitura da foto dele.
--   6. API do Muse: permissões das funções novas. Limpeza de órfãos: fotos de veículo contam.
-- =============================================================================

-- --- 1. Anotações do mestre --------------------------------------------------------------------
alter table public.campaign_notes drop constraint campaign_notes_individual;
alter table public.campaign_notes
  add constraint campaign_notes_private check (visibility in ('author', 'gm'));

drop policy "Anotações: só o autor lê" on public.campaign_notes;
create policy "Anotações: o autor lê as suas e os mestres leem as do mestre"
  on public.campaign_notes for select to authenticated
  using (
    case when visibility = 'gm' then private.is_campaign_gm(campaign_id)
      else author_id = (select auth.uid()) and private.is_campaign_member(campaign_id) end
  );

drop policy "Participantes escrevem anotações próprias" on public.campaign_notes;
create policy "Participantes escrevem anotações próprias"
  on public.campaign_notes for insert to authenticated
  with check (
    author_id = (select auth.uid()) and private.can_participate(campaign_id)
    and (visibility = 'author' or private.is_campaign_gm(campaign_id))
  );
drop policy "Autor edita as próprias anotações" on public.campaign_notes;
create policy "Autor edita as próprias anotações"
  on public.campaign_notes for update to authenticated
  using (author_id = (select auth.uid()) and private.can_participate(campaign_id))
  with check (
    author_id = (select auth.uid()) and private.can_participate(campaign_id)
    and (visibility = 'author' or private.is_campaign_gm(campaign_id))
  );

-- As imagens seguem a mesma regra da anotação.
create or replace function private.can_read_campaign_note(p_note_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.campaign_notes n
    where n.id = p_note_id
      and case when n.visibility = 'gm' then private.is_campaign_gm(n.campaign_id)
        else n.author_id = (select auth.uid()) end
  );
$$;

-- --- 2. Subgrupos ------------------------------------------------------------------------------
-- Apagar o grupo de fora não apaga o de dentro: ele volta a ser um grupo principal.
alter table public.library_folders
  add column parent_id uuid,
  add constraint library_folders_parent_fkey foreign key (parent_id, campaign_id)
    references public.library_folders (id, campaign_id) on delete set null (parent_id);
comment on column public.library_folders.parent_id is
  'Grupo ou pasta em que este fica ("Arasaka" > "Elite Arasaka"). Um nível só.';
create index library_folders_parent_idx on public.library_folders (parent_id)
  where parent_id is not null;
grant insert (parent_id), update (parent_id) on table public.library_folders to authenticated;

create function private.library_folders_parent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.parent_id is null then
    return new;
  end if;
  if new.parent_id = new.id or not exists (
    select 1 from public.library_folders f
    where f.id = new.parent_id and f.campaign_id = new.campaign_id
      and f.kind = new.kind and f.parent_id is null
  ) then
    raise exception 'Um subgrupo fica dentro de um grupo principal do mesmo tipo.' using errcode = '23514';
  end if;
  if exists (select 1 from public.library_folders f where f.parent_id = new.id) then
    raise exception 'Este grupo já tem subgrupos: tire-os antes de pôr ele dentro de outro.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.library_folders_parent() from public;
create trigger library_folders_parent
  before insert or update of parent_id on public.library_folders
  for each row execute function private.library_folders_parent();

-- --- 3. Campos novos da ficha ------------------------------------------------------------------
create or replace function private.cp_humanity_max(p_sheet jsonb, p_permanent integer, p_lost jsonb)
returns integer
language sql
immutable
set search_path = ''
as $$
  select greatest(0, private.cp_int(p_sheet #> '{stats,emp}', 5) * 10
    + least(100, greatest(0, private.cp_int(p_sheet #> '{vessel,humanityBonus}', 0)))
    - p_permanent - coalesce((
    select sum(case when piece ->> 'group' = 'borgware' then 4 else 2 end)
    from jsonb_array_elements(
      case when jsonb_typeof(p_sheet -> 'cyberware') = 'array'
        then p_sheet -> 'cyberware' else '[]'::jsonb end
    ) as items (piece)
    where p_lost ? (piece ->> 'id')
  ), 0)::integer);
$$;

create function private.characters_keep_cp_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.system_id <> 'cyberpunk-red' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.sheet := new.sheet - 'vessel';
    return new;
  end if;
  -- App anterior a esta rodada: grava a ficha sem a lista de veículos.
  if not new.sheet ? 'vehicles' and old.sheet ? 'vehicles' then
    new.sheet := new.sheet || jsonb_build_object('vehicles', old.sheet -> 'vehicles');
  end if;
  -- O corpo projetado muda o limite de Humanidade: só o mestre escreve.
  if new.sheet -> 'vessel' is distinct from old.sheet -> 'vessel'
    and (not new.sheet ? 'vessel' or not private.can_read_character_secrets(new.id))
  then
    new.sheet := (new.sheet - 'vessel') || case when old.sheet ? 'vessel'
      then jsonb_build_object('vessel', old.sheet -> 'vessel') else '{}'::jsonb end;
  end if;
  return new;
end;
$$;
revoke all on function private.characters_keep_cp_fields() from public;
-- Antes de `characters_00_humanity`, que usa o limite do corpo projetado.
create trigger characters_00_fields
  before insert or update of sheet on public.characters
  for each row execute function private.characters_keep_cp_fields();

-- --- 4. Transferência de corpo -----------------------------------------------------------------
create table public.body_transfers (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters (id) on delete cascade,
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  -- A ficha usada como corpo continua na Biblioteca; se for apagada, o nome fica.
  body_id uuid references public.characters (id) on delete set null,
  body_name text not null,
  before_sheet jsonb not null,
  before_secrets jsonb not null default '{}'::jsonb,
  before_hp jsonb,
  applied_by uuid references public.profiles (id) on delete set null,
  applied_at timestamptz not null default now(),
  reverted_at timestamptz
);
comment on table public.body_transfers is
  'Registro das transferências de corpo (Cyberpunk RED), com a ficha de antes para desfazer. Só o mestre lê.';
create index body_transfers_character_idx on public.body_transfers (character_id, applied_at desc);
alter table public.body_transfers enable row level security;
create policy "Transferências de corpo: só o mestre lê"
  on public.body_transfers for select to authenticated
  using (private.is_campaign_gm(campaign_id) and private.can_read_character_secrets(character_id));
revoke all on table public.body_transfers from anon, authenticated;
grant select on table public.body_transfers to authenticated;
grant all on table public.body_transfers to service_role;

-- Grava a ficha pronta e os PV juntos; a conta da ficha nova é a de `transferBody` (rpg-systems).
create function private.write_swapped_body(
  p_character_id uuid, p_sheet jsonb, p_hp_current integer, p_hp_max integer
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version integer;
begin
  if jsonb_typeof(p_sheet) is distinct from 'object'
    or p_sheet #> '{humanity,full}' is distinct from 'true'::jsonb
    or p_hp_max is null or p_hp_max < 1 or p_hp_current is null
  then
    raise exception 'Mande a ficha completa e os Pontos de Vida.' using errcode = '22023';
  end if;
  update public.characters set sheet = p_sheet where id = p_character_id returning version into v_version;
  update public.character_resources
    set max = p_hp_max, current = greatest(0, least(p_hp_current, p_hp_max))
    where character_id = p_character_id and key = 'pv';
  return v_version;
end;
$$;
revoke all on function private.write_swapped_body(uuid, jsonb, integer, integer) from public;

create function public.apply_body_transfer(
  p_character_id uuid,
  p_body_id uuid,
  p_expected_version integer,
  p_sheet jsonb,
  p_hp_current integer,
  p_hp_max integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_character public.characters;
  v_body public.characters;
  v_id uuid;
begin
  select * into v_character from public.characters c where c.id = p_character_id for update;
  if v_character.campaign_id is null or not private.can_manage_campaign(v_character.campaign_id) then
    raise exception 'Só o mestre transfere o corpo de um personagem da campanha dele.'
      using errcode = '42501';
  end if;
  select * into v_body from public.characters c where c.id = p_body_id;
  if v_body.npc_campaign_id is distinct from v_character.campaign_id
    or v_body.owner_id is distinct from (select auth.uid())
    or v_body.system_id <> 'cyberpunk-red' or v_character.system_id <> 'cyberpunk-red'
  then
    raise exception 'O corpo é uma ficha completa de Cyberpunk RED da Biblioteca desta campanha.'
      using errcode = '42501';
  end if;
  if v_character.version <> p_expected_version then
    raise exception 'A ficha mudou enquanto você escolhia. Abra de novo e confira.' using errcode = 'CVTRN';
  end if;
  insert into public.body_transfers (
    character_id, campaign_id, body_id, body_name, before_sheet, before_secrets, before_hp, applied_by
  )
  values (
    v_character.id, v_character.campaign_id, v_body.id, v_body.name, v_character.sheet,
    coalesce((select s.data from public.character_secrets s where s.character_id = v_character.id), '{}'::jsonb),
    (select jsonb_build_object('current', r.current, 'max', r.max) from public.character_resources r
      where r.character_id = v_character.id and r.key = 'pv'),
    (select auth.uid())
  )
  returning id into v_id;
  perform private.write_swapped_body(p_character_id, p_sheet, p_hp_current, p_hp_max);
  return v_id;
end;
$$;

create function public.revert_body_transfer(
  p_transfer_id uuid,
  p_expected_version integer,
  p_sheet jsonb,
  p_hp_current integer,
  p_hp_max integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_transfer public.body_transfers;
  v_character public.characters;
begin
  select * into v_transfer from public.body_transfers t where t.id = p_transfer_id for update;
  select * into v_character from public.characters c where c.id = v_transfer.character_id for update;
  if v_character.campaign_id is null
    or v_character.campaign_id is distinct from v_transfer.campaign_id
    or not private.can_manage_campaign(v_character.campaign_id)
  then
    raise exception 'Só o mestre desfaz a transferência de corpo.' using errcode = '42501';
  end if;
  if v_transfer.reverted_at is not null or exists (
    select 1 from public.body_transfers t
    where t.character_id = v_transfer.character_id and t.reverted_at is null
      and t.applied_at > v_transfer.applied_at
  ) then
    raise exception 'Desfaça primeiro a transferência mais recente.' using errcode = 'CVTRN';
  end if;
  if v_character.version <> p_expected_version then
    raise exception 'A ficha mudou enquanto você escolhia. Abra de novo e confira.' using errcode = 'CVTRN';
  end if;
  perform private.write_swapped_body(v_character.id, p_sheet, p_hp_current, p_hp_max);
  update public.body_transfers set reverted_at = now() where id = v_transfer.id;
end;
$$;

-- --- 5. Veículos -------------------------------------------------------------------------------
-- Quem pode passar o veículo adiante: o mestre (qualquer ficha da campanha) ou o dono, na mesa dele.
create function private.vehicle_campaign(p_character_id uuid)
returns table (campaign_id uuid, is_gm boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select home.id, private.can_manage_campaign(home.id)
  from public.characters c
  cross join lateral (select coalesce(c.campaign_id, c.npc_campaign_id) as id) as home
  where c.id = p_character_id and c.system_id = 'cyberpunk-red' and home.id is not null
    and private.can_participate(home.id)
    and (c.owner_id = (select auth.uid())
      or (c.campaign_id is not null and private.can_manage_campaign(home.id)));
$$;
revoke all on function private.vehicle_campaign(uuid) from public;

create function public.list_vehicle_recipients(p_character_id uuid)
returns table (id uuid, name text, is_npc boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.campaign_id is null
  from private.vehicle_campaign(p_character_id) as v
  join public.characters c on c.campaign_id = v.campaign_id
    or (v.is_gm and c.npc_campaign_id = v.campaign_id and c.owner_id = (select auth.uid()))
  where c.id <> p_character_id and c.system_id = 'cyberpunk-red'
  order by c.campaign_id is null, c.name;
$$;

create function public.transfer_vehicle(p_from uuid, p_vehicle_id text, p_to uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_vehicle jsonb;
  v_there jsonb;
begin
  if not exists (select 1 from public.list_vehicle_recipients(p_from) r where r.id = p_to) then
    raise exception 'O veículo só passa para outro personagem da mesma mesa.' using errcode = '42501';
  end if;
  -- Sempre na mesma ordem, para duas trocas cruzadas não travarem uma à outra.
  perform 1 from public.characters c where c.id in (p_from, p_to) order by c.id for update;
  select item into v_vehicle
  from public.characters c, jsonb_array_elements(
    case when jsonb_typeof(c.sheet -> 'vehicles') = 'array'
      then c.sheet -> 'vehicles' else '[]'::jsonb end) as items (item)
  where c.id = p_from and item ->> 'id' = p_vehicle_id
  limit 1;
  if v_vehicle is null then
    raise exception 'Este veículo não está mais na ficha.' using errcode = 'CVTRN';
  end if;
  select case when jsonb_typeof(c.sheet -> 'vehicles') = 'array'
    then c.sheet -> 'vehicles' else '[]'::jsonb end
  into v_there from public.characters c where c.id = p_to;
  if jsonb_array_length(v_there) >= 40 then
    raise exception 'A outra ficha já tem 40 veículos.' using errcode = 'CVTRN';
  end if;
  -- Id novo: o antigo pode repetir um que já existe na outra ficha.
  v_vehicle := v_vehicle || jsonb_build_object('id', 't' || replace(gen_random_uuid()::text, '-', ''));
  update public.characters c
    set sheet = c.sheet || jsonb_build_object('vehicles', coalesce((
      select jsonb_agg(item order by position)
      from jsonb_array_elements(c.sheet -> 'vehicles') with ordinality as items (item, position)
      where item ->> 'id' is distinct from p_vehicle_id
    ), '[]'::jsonb))
    where c.id = p_from;
  update public.characters c
    set sheet = c.sheet || jsonb_build_object('vehicles', v_there || jsonb_build_array(v_vehicle))
    where c.id = p_to;
  return v_vehicle ->> 'id';
end;
$$;

-- A foto continua na pasta de quem a enviou; quem vê a ficha em que o veículo está vê a foto.
create function private.can_read_vehicle_image(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.characters c
    where c.system_id = 'cyberpunk-red'
      and private.can_view_character_row(c.owner_id, c.campaign_id)
      and c.sheet @> jsonb_build_object('vehicles', jsonb_build_array(jsonb_build_object('image', p_name)))
  );
$$;
revoke all on function private.can_read_vehicle_image(text) from public;
grant execute on function private.can_read_vehicle_image(text) to authenticated, service_role;
create policy "Fotos de veículo: quem vê a ficha lê"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'campaign-media'
    and split_part(name, '/', 1) = 'characters'
    and split_part(name, '/', 3) like 'veiculo-%'
    and private.can_read_vehicle_image(name)
  );

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.apply_body_transfer(uuid, uuid, integer, jsonb, integer, integer)',
    'public.revert_body_transfer(uuid, integer, jsonb, integer, integer)',
    'public.list_vehicle_recipients(uuid)',
    'public.transfer_vehicle(uuid, text, uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end;
$$;

-- --- 6. API do Muse e limpeza de órfãos --------------------------------------------------------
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
                    'list_vehicle_recipients') then 'ler'
      when obj in ('api_image_upload_permit') then 'imagens'
      when obj in ('revoke_campaign_invite') then 'campanhas'
      when obj in ('reorder_session_blocks', 'duplicate_session',
                    'adjust_session_entity_hp', 'tick_session_entity_conditions',
                    'list_video_trash', 'clear_video_trash') then 'sessoes'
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
    union select vehicle.value ->> 'image'
      from public.characters c, jsonb_array_elements(
        case when jsonb_typeof(c.sheet -> 'vehicles') = 'array'
          then c.sheet -> 'vehicles' else '[]'::jsonb end) as vehicle(value)
      where c.system_id = 'cyberpunk-red' and vehicle.value ->> 'image' <> ''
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
