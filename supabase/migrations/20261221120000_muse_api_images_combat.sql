-- =============================================================================
-- API do Muse: imagens, combate e transcrição (2026-12-21).
--
-- Permissões por chave: conduzir o combate pede "sessoes"; vida e condições de personagem pedem
-- "personagens"; enviar imagem pede "imagens"; ler transcrição pede "ler". O RLS e as funções de
-- sempre continuam decidindo quem pode o quê: aqui só se diz que chave alcança cada recurso.
--
-- Imagens: o Storage não passa pelo gancho do PostgREST, então a requisição da API chega lá como
-- `anon`, com o bilhete no cabeçalho. Antes de enviar ou de assinar uma URL, a API pede ao banco
-- (já como o dono) uma autorização para UM caminho:
--   * enviar: o banco tenta a inserção com as políticas do dono e desfaz; se a tela deixaria, vale;
--   * ler: vale se o dono enxerga o arquivo pelas políticas de sempre.
-- A autorização vale para aquele bilhete e aquele caminho e vence com o bilhete (2 minutos). Sem
-- bilhete válido no cabeçalho, `anon` continua sem acesso a nada.
-- =============================================================================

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
                    'api_image_read_permit') then 'ler'
      when obj in ('api_image_upload_permit') then 'imagens'
      when obj in ('revoke_campaign_invite') then 'campanhas'
      when obj in ('reorder_session_blocks', 'duplicate_session',
                    'adjust_session_entity_hp', 'tick_session_entity_conditions') then 'sessoes'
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
    when obj in ('sessions', 'session_blocks', 'campaign_boards', 'campaign_handouts',
                 'session_entities', 'encounters', 'encounter_combatants') then 'sessoes'
    when obj in ('creatures', 'creature_gm_data') then 'biblioteca'
    when obj in ('session_maps', 'map_tokens', 'session_map_secrets', 'session_cast') then 'mapas'
    when obj in ('characters', 'character_resources', 'character_items', 'character_abilities',
                 'character_conditions')
      then 'personagens'
    else null
  end;
end;
$$;

-- --- Autorização por arquivo --------------------------------------------------------------------

create table private.api_image_permits (
  ticket_hash text not null references private.api_tickets (ticket_hash) on delete cascade,
  path text not null check (char_length(path) between 1 and 300),
  action text not null check (action in ('enviar', 'ler')),
  primary key (ticket_hash, path, action)
);
alter table private.api_image_permits enable row level security;
revoke all on table private.api_image_permits from public, anon, authenticated;
comment on table private.api_image_permits is
  'API do Muse: arquivo que um bilhete pode enviar ou ler no Storage. Some com o bilhete.';

-- Hash do bilhete desta requisição, se ele ainda valer (chave não revogada nem vencida).
create function private.api_current_ticket_hash()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  ticket text;
begin
  begin
    ticket := nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-codexveil-ticket';
  exception when others then
    return null;
  end;
  if ticket is null or not exists (select 1 from public.api_ticket_owner(ticket)) then
    return null;
  end if;
  return encode(extensions.digest(ticket, 'sha256'), 'hex');
end;
$$;
revoke all on function private.api_current_ticket_hash() from public, anon, authenticated;

create function private.api_grant_image(p_path text, p_actions text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  hash text := private.api_current_ticket_hash();
begin
  if hash is null then
    raise exception 'Só a API do Muse pede autorização de imagem.' using errcode = '42501';
  end if;
  insert into private.api_image_permits (ticket_hash, path, action)
  select hash, p_path, wanted from unnest(p_actions) as wanted
  on conflict do nothing;
end;
$$;
-- O esquema `private` não é exposto pela API; `authenticated` só chega aqui pelas funções abaixo.
revoke all on function private.api_grant_image(text, text[]) from public, anon;
grant execute on function private.api_grant_image(text, text[]) to authenticated;

-- Roda como o dono (security invoker): a política do Storage é a mesma da tela.
create function public.api_image_upload_permit(p_path text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  begin
    insert into storage.objects (bucket_id, name, owner_id)
    values ('campaign-media', p_path, (select auth.uid())::text);
    -- A inserção foi só um ensaio: este erro a desfaz.
    raise exception 'ensaio' using errcode = 'CVK01';
  exception when sqlstate 'CVK01' then
    null;
  end;
  -- Quem envia vê o próprio envio, como na tela.
  perform private.api_grant_image(p_path, array['enviar', 'ler']);
end;
$$;
revoke all on function public.api_image_upload_permit(text) from public, anon;
grant execute on function public.api_image_upload_permit(text) to authenticated;

-- Devolve falso quando o arquivo não existe ou o dono não o enxerga (sem dizer qual dos dois).
create function public.api_image_read_permit(p_path text)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from storage.objects o where o.bucket_id = 'campaign-media' and o.name = p_path
  ) then
    return false;
  end if;
  perform private.api_grant_image(p_path, array['ler']);
  return true;
end;
$$;
revoke all on function public.api_image_read_permit(text) from public, anon;
grant execute on function public.api_image_read_permit(text) to authenticated;

-- Usada nas políticas abaixo; em `public` porque `anon` não tem acesso ao esquema `private`.
create function public.api_image_allowed(p_path text, p_action text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.api_image_permits p
    where p.ticket_hash = private.api_current_ticket_hash()
      and p.path = p_path
      and p.action = p_action
  );
$$;
revoke all on function public.api_image_allowed(text, text) from public, authenticated;
grant execute on function public.api_image_allowed(text, text) to anon;

create policy "API do Muse: envio autorizado pelo dono"
  on storage.objects for insert to anon
  with check (bucket_id = 'campaign-media' and public.api_image_allowed(name, 'enviar'));

create policy "API do Muse: leitura autorizada pelo dono"
  on storage.objects for select to anon
  using (bucket_id = 'campaign-media' and public.api_image_allowed(name, 'ler'));
