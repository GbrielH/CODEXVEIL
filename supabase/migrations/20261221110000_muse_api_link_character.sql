-- =============================================================================
-- API do Muse: vincular e desvincular personagem já criado (2026-12-21).
--   * A chave com a permissão "personagens" passa a poder chamar as duas funções que a tela usa.
--     Elas conferem dono, participação, sistema e "um personagem por campanha" como sempre.
--   * O resto da lista é igual ao de 20261220120000_muse_api.sql. As permissões de execução
--     continuam as mesmas (`create or replace` as preserva).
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
                    'campaign_session_state', 'campaign_session_in_progress') then 'ler'
      when obj in ('revoke_campaign_invite') then 'campanhas'
      when obj in ('reorder_session_blocks', 'duplicate_session') then 'sessoes'
      when obj in ('create_character', 'set_character_npc_campaign', 'set_character_npc_listed',
                    'set_character_campaign', 'set_character_campaign_with_answers')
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
    when obj in ('sessions', 'session_blocks', 'campaign_boards', 'campaign_handouts') then 'sessoes'
    when obj in ('creatures', 'creature_gm_data') then 'biblioteca'
    when obj in ('session_maps', 'map_tokens', 'session_map_secrets', 'session_cast') then 'mapas'
    when obj in ('characters', 'character_resources', 'character_items', 'character_abilities')
      then 'personagens'
    else null
  end;
end;
$$;
