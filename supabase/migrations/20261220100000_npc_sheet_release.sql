-- NPC de ficha completa liberado na Biblioteca dos jogadores.
--
-- A ficha completa (characters com npc_campaign_id) continua só do mestre que a criou. "Liberar"
-- cria (ou reabre) um cartão público na Biblioteca (creatures, tipo npc) ligado à ficha por
-- npc_character_id: os jogadores veem nome, descrição e imagem do cartão, nunca a ficha
-- (Humanidade, segredos, números). Um cartão por ficha em cada campanha.

alter table public.creatures
  add column npc_character_id uuid references public.characters (id) on delete set null;

create unique index creatures_npc_character_id_key
  on public.creatures (campaign_id, npc_character_id)
  where npc_character_id is not null;

-- Só liga a uma ficha do próprio mestre guardada nesta campanha.
create function private.check_creature_npc_character()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.npc_character_id is not null and not exists (
    select 1
    from public.characters c
    where c.id = new.npc_character_id
      and c.owner_id = (select auth.uid())
      and c.npc_campaign_id = new.campaign_id
      and c.campaign_id is null
  ) then
    raise exception 'A ficha precisa ser um NPC seu guardado nesta campanha.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function private.check_creature_npc_character() from public;

create trigger creatures_check_npc_character
  before insert or update of npc_character_id on public.creatures
  for each row
  when (new.npc_character_id is not null)
  execute function private.check_creature_npc_character();

grant insert (npc_character_id) on table public.creatures to authenticated;
