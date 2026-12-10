-- Ordem Paranormal RPG 2 (playtest Beta): a rodada de combate não tem iniciativa; ela anda em
-- três fases (geral, ataques à distância, ataques corpo a corpo). O mestre marca a fase no
-- encontro, e o resumo do turno que os jogadores leem (`campaign_turns`) recebe a mesma fase.
-- Nos outros sistemas a coluna fica em 0 e não aparece.

alter table public.encounters
  add column phase smallint not null default 0 check (phase between 0 and 2);

comment on column public.encounters.phase is
  'Fase da rodada (Ordem 2): 0 geral, 1 ataques à distância, 2 ataques corpo a corpo.';

grant update (phase) on table public.encounters to authenticated;

alter table public.campaign_turns
  add column phase smallint not null default 0 check (phase between 0 and 2);

-- Copia a fase para o resumo. Roda depois de `encounters_refresh_turn` (ordem alfabética dos
-- gatilhos), que cria ou atualiza a linha do resumo.
create function private.encounters_sync_phase()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.campaign_turns t
  set phase = new.phase
  where t.encounter_id = new.id and t.phase is distinct from new.phase;
  return null;
end;
$$;

revoke all on function private.encounters_sync_phase() from public;

create trigger encounters_sync_phase
  after insert or update on public.encounters
  for each row execute function private.encounters_sync_phase();
