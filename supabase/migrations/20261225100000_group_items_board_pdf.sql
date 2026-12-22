-- =============================================================================
-- Rodada da madrugada de 21/12/2026.
--
--   1. Grupos da Biblioteca recebem itens (a mesma pasta serve a NPC, inimigo e item).
--   2. NPC básico vira inimigo, e vice-versa, sem recriar.
--   3. PDF no Quadro: bucket próprio, liberado aos jogadores por uma Revelação.
--   4. API do Muse: enviar, ler e apagar esses PDFs.
-- =============================================================================

-- --- 1. Itens nos grupos ------------------------------------------------------------------------
create or replace function private.library_entries_check()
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
    if num_nonnulls(new.creature_id, new.character_id, new.item_id) <> 1 then
      raise exception 'Grupo recebe NPC, inimigo ou item. Use uma pasta Personalizada para o resto.'
        using errcode = '23514';
    end if;
    -- Cada ficha ou item fica em um grupo só: entrar em outro tira do anterior.
    delete from public.library_entries e
    using public.library_folders f
    where f.id = e.folder_id and f.kind = 'grupo' and e.campaign_id = new.campaign_id
      and e.id <> new.id and e.folder_id <> new.folder_id
      and (e.creature_id = new.creature_id or e.character_id = new.character_id
        or e.item_id = new.item_id);
  end if;
  if tg_op = 'INSERT' and (
    select count(*) from public.library_entries e where e.campaign_id = new.campaign_id
  ) >= 3000 then
    raise exception 'A Biblioteca chegou ao limite de itens organizados.' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- --- 2. NPC <-> inimigo na ficha básica ---------------------------------------------------------
-- Só muda onde a ficha é listada: `stats`, segredos, imagem, grupo e liberação são outras colunas.
grant update (kind) on table public.creatures to authenticated;

-- --- 3. PDFs ------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('campaign-files', 'campaign-files', false, 20971520, array['application/pdf'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- `campaigns/<campanha>/files/<uuid>.pdf`: a campanha do caminho, ou nulo se ele não tem esse formato.
create function private.campaign_file_campaign(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name ~ '^campaigns/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/files/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.]pdf$'
    then split_part(p_name, '/', 2)::uuid
  end;
$$;

alter table public.campaign_handouts
  add column file_path text,
  add column file_name text,
  add constraint campaign_handouts_file check (
    (file_path is null and file_name is null)
    or (file_path is not null and file_name is not null
      and private.campaign_file_campaign(file_path) is not distinct from campaign_id
      and char_length(btrim(file_name)) between 1 and 160 and private.is_single_line(file_name))
  );
comment on column public.campaign_handouts.file_path is
  'PDF em `campaign-files`, o mesmo arquivo do Quadro. O jogador só o lê com a Revelação revelada.';
create index campaign_handouts_file_idx on public.campaign_handouts (file_path)
  where file_path is not null;
grant insert (file_path, file_name) on table public.campaign_handouts to authenticated;

create function private.can_read_campaign_file(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.campaign_file_campaign(p_name) is not null and (
    private.is_campaign_gm(private.campaign_file_campaign(p_name))
    or exists (
      select 1 from public.campaign_handouts h
      where h.file_path = p_name
        and private.can_read_handout_row(h.campaign_id, h.is_revealed, h.audience, h.character_ids)
    )
  );
$$;

-- Em uso: algum quadro da campanha ainda tem o item, ou uma Revelação aponta para ele.
create function private.campaign_file_in_use(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.campaign_handouts h where h.file_path = p_name)
    or exists (
      select 1 from public.campaign_boards b
      where b.campaign_id = private.campaign_file_campaign(p_name)
        and b.items @> jsonb_build_array(jsonb_build_object('path', p_name))
    );
$$;

create function private.can_write_campaign_file(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.campaign_file_campaign(p_name) is not null
    and private.can_manage_campaign(private.campaign_file_campaign(p_name));
$$;

revoke all on function private.campaign_file_campaign(text), private.can_read_campaign_file(text),
  private.campaign_file_in_use(text), private.can_write_campaign_file(text) from public;
grant execute on function private.campaign_file_campaign(text), private.can_read_campaign_file(text),
  private.campaign_file_in_use(text), private.can_write_campaign_file(text)
  to authenticated, service_role;

create policy "PDFs da campanha: lê o mestre e quem recebeu a Revelação"
  on storage.objects for select to authenticated
  using (bucket_id = 'campaign-files' and private.can_read_campaign_file(name));
create policy "PDFs da campanha: o mestre envia"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'campaign-files' and private.can_write_campaign_file(name));
create policy "PDFs da campanha: o mestre apaga o que não está em uso"
  on storage.objects for delete to authenticated
  using (bucket_id = 'campaign-files' and private.can_write_campaign_file(name)
    and not private.campaign_file_in_use(name));

create function public.list_orphan_files(p_min_age_hours integer default 24, p_limit integer default 1000)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'campaign-files'
    and o.created_at < now() - make_interval(hours => greatest(p_min_age_hours, 1))
    and not private.campaign_file_in_use(o.name)
  order by o.created_at
  limit least(greatest(p_limit, 1), 1000);
$$;
revoke all on function public.list_orphan_files(integer, integer) from public, anon, authenticated;
grant execute on function public.list_orphan_files(integer, integer) to service_role;

-- --- 4. API do Muse -----------------------------------------------------------------------------
alter table private.api_image_permits drop constraint api_image_permits_action_check;
alter table private.api_image_permits
  add constraint api_image_permits_action_check check (action in ('enviar', 'ler', 'apagar'));

create function public.api_file_upload_permit(p_path text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not private.can_write_campaign_file(p_path) then
    raise exception 'Só o mestre envia PDF para o quadro.' using errcode = '42501';
  end if;
  perform private.api_grant_image(p_path, array['enviar', 'ler']);
end;
$$;

-- Roda como o dono da chave: as políticas do Storage acima decidem se ele enxerga o arquivo.
create function public.api_file_read_permit(p_path text)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from storage.objects o where o.bucket_id = 'campaign-files' and o.name = p_path
  ) then
    return false;
  end if;
  perform private.api_grant_image(p_path, array['ler']);
  return true;
end;
$$;

-- Falso quando ainda há um item ou uma Revelação com o arquivo: aí ele fica.
create function public.api_file_delete_permit(p_path text)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if not private.can_write_campaign_file(p_path) or private.campaign_file_in_use(p_path) then
    return false;
  end if;
  perform private.api_grant_image(p_path, array['ler', 'apagar']);
  return true;
end;
$$;
revoke all on function public.api_file_upload_permit(text), public.api_file_read_permit(text),
  public.api_file_delete_permit(text) from public, anon;
grant execute on function public.api_file_upload_permit(text), public.api_file_read_permit(text),
  public.api_file_delete_permit(text) to authenticated;

create policy "API do Muse: PDF autorizado pelo dono (enviar)"
  on storage.objects for insert to anon
  with check (bucket_id = 'campaign-files' and public.api_image_allowed(name, 'enviar'));
create policy "API do Muse: PDF autorizado pelo dono (ler)"
  on storage.objects for select to anon
  using (bucket_id = 'campaign-files' and public.api_image_allowed(name, 'ler'));
create policy "API do Muse: PDF autorizado pelo dono (apagar)"
  on storage.objects for delete to anon
  using (bucket_id = 'campaign-files' and public.api_image_allowed(name, 'apagar'));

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
                    'list_vehicle_recipients', 'api_file_read_permit') then 'ler'
      when obj in ('api_image_upload_permit') then 'imagens'
      when obj in ('revoke_campaign_invite') then 'campanhas'
      when obj in ('reorder_session_blocks', 'duplicate_session',
                    'adjust_session_entity_hp', 'tick_session_entity_conditions',
                    'list_video_trash', 'clear_video_trash',
                    'api_file_upload_permit', 'api_file_delete_permit') then 'sessoes'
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
