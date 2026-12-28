-- Permissão `livros` da chave do Muse: abre as rotas de livros e regras da API. As chaves existentes
-- conservam tudo o que já fazem; quem lê cada livro continua decidido pela RLS.
alter table public.api_keys drop constraint api_keys_scopes_check;
alter table public.api_keys add constraint api_keys_scopes_check check (
  cardinality(scopes) between 1 and 8
  and scopes <@ array[
    'ler', 'campanhas', 'sessoes', 'biblioteca', 'mapas', 'personagens', 'imagens', 'livros'
  ]
);

-- Quem já tinha liberado tudo continua com tudo: a chave ativa com as sete permissões ganha a nova.
update public.api_keys
  set scopes = scopes || array['livros']
  where scopes @> array[
      'ler', 'campanhas', 'sessoes', 'biblioteca', 'mapas', 'personagens', 'imagens'
    ]
    and not scopes @> array['livros']
    and revoked_at is null
    and (expires_at is null or expires_at > now());

create or replace function public.add_api_key_scopes(p_key_id uuid, p_scopes text[])
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  result text[];
begin
  if (select auth.uid()) is null or (select auth.jwt()) ->> 'api_key_id' is not null then
    raise exception 'Entre na sua conta para mudar as permissões.' using errcode = '42501';
  end if;
  if p_scopes is null or cardinality(p_scopes) = 0 or not (
    p_scopes <@ array[
      'ler', 'campanhas', 'sessoes', 'biblioteca', 'mapas', 'personagens', 'imagens', 'livros'
    ]
  ) then
    raise exception 'Permissão desconhecida.' using errcode = '22023';
  end if;
  update public.api_keys k
    set scopes = (select array_agg(distinct s order by s) from unnest(k.scopes || p_scopes) as s)
    where k.id = p_key_id
      and k.user_id = (select auth.uid())
      and k.revoked_at is null
      and (k.expires_at is null or k.expires_at > now())
    returning k.scopes into result;
  if result is null then
    raise exception 'Esta chave não está mais ativa. Gere outra.' using errcode = '22023';
  end if;
  return result;
end;
$$;
revoke all on function public.add_api_key_scopes(uuid, text[]) from public, anon;
grant execute on function public.add_api_key_scopes(uuid, text[]) to authenticated, service_role;

-- Mesma busca do Tomo, com desempate estável, posição e total para o Muse.
-- O invocador continua sujeito à RLS de book_entries.
create function public.search_book_entries_page(
  p_pack_ids uuid[],
  p_kinds text[],
  p_question text,
  p_limit integer,
  p_offset integer
)
returns table (pack_id uuid, kind text, name text, data jsonb, score real, total bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with words as (
    select nullif(array_to_string(tsvector_to_array(to_tsvector('pg_catalog.portuguese',
      regexp_replace(
        translate(lower(left(p_question, 600)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'),
        '[^a-z0-9]+', ' ', 'g'))), ' | '), '')::tsquery as query
  ),
  found as (
    select e.id, e.pack_id, e.kind, e.name, e.data,
      ts_rank(
        setweight(to_tsvector('pg_catalog.portuguese',
          translate(lower(e.name), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')), 'A')
        || to_tsvector('pg_catalog.portuguese',
          translate(lower(left(e.data::text, 200000)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')),
        w.query, 1) as score
    from public.book_entries e cross join words w
    where w.query is not null and e.pack_id = any (p_pack_ids) and e.kind = any (p_kinds)
  )
  select f.pack_id, f.kind, f.name, f.data, f.score, count(*) over ()
  from found f
  where f.score > 0
  order by f.score desc, f.name, f.pack_id, f.kind, f.id
  limit least(greatest(coalesce(p_limit, 6), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$$;
revoke all on function public.search_book_entries_page(uuid[], text[], text, integer, integer)
  from public, anon;
grant execute on function public.search_book_entries_page(uuid[], text[], text, integer, integer)
  to authenticated, service_role;

-- Igual à versão anterior, mais as duas buscas de leitura (o cliente as chama por POST).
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
                    'list_vehicle_recipients', 'api_file_read_permit', 'current_music',
                    'current_cutscene', 'search_book_entries',
                    'search_book_entries_page') then 'ler'
      when obj in ('api_image_upload_permit') then 'imagens'
      when obj in ('revoke_campaign_invite') then 'campanhas'
      when obj in ('reorder_session_blocks', 'duplicate_session',
                    'adjust_session_entity_hp', 'tick_session_entity_conditions',
                    'list_video_trash', 'clear_video_trash',
                    'api_file_upload_permit', 'api_file_delete_permit',
                    'play_music', 'control_music',
                    'play_cutscene', 'control_cutscene') then 'sessoes'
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
