-- Rodada de 2026-12-21 (tarde):
--   1. Dado do mestre por campanha: ele escolhe um dos dados salvos nas Configurações da campanha, como
--      o personagem já faz. Vale para as rolagens dele naquela mesa; sem escolha, o padrão do perfil.
--   2. Permissão nova numa chave do Muse que já existe, sem revogar nem colar outra chave.

alter table public.campaign_members
  add column dice_id uuid references public.user_dice (id) on delete set null;
comment on column public.campaign_members.dice_id is
  'Dado salvo que o mestre usa nas rolagens desta campanha (null = o padrão do perfil).';

create function public.set_my_campaign_dice(p_campaign_id uuid, p_dice_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_campaign_gm(p_campaign_id) then
    raise exception 'Só o mestre escolhe o dado do mestre.' using errcode = '42501';
  end if;
  if p_dice_id is not null and not exists (
    select 1 from public.user_dice d where d.id = p_dice_id and d.owner_id = (select auth.uid())
  ) then
    raise exception 'Escolha um dos seus dados salvos.' using errcode = '42501';
  end if;
  update public.campaign_members
    set dice_id = p_dice_id
    where campaign_id = p_campaign_id and user_id = (select auth.uid());
end;
$$;
revoke all on function public.set_my_campaign_dice(uuid, uuid) from public, anon;
grant execute on function public.set_my_campaign_dice(uuid, uuid) to authenticated, service_role;

-- Só soma permissões (tirar continua sendo revogar), só em chave ativa e só pela sessão normal do dono:
-- a própria chave nunca aumenta o que pode fazer. Vale já na próxima chamada.
create function public.add_api_key_scopes(p_key_id uuid, p_scopes text[])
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
    p_scopes <@ array['ler', 'campanhas', 'sessoes', 'biblioteca', 'mapas', 'personagens', 'imagens']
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
