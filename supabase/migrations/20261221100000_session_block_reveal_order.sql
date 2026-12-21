-- =============================================================================
-- Ordem de liberação do roteiro (2026-12-21).
--   * O jogador vê os trechos liberados da sessão como uma lista, na ordem em que o mestre
--     liberou (um trecho liberado depois entra no fim, mesmo que esteja no meio do roteiro).
--   * `revealed_at` marca a hora da liberação e volta a nulo quando o mestre oculta; liberar de
--     novo conta como uma liberação nova (vai para o fim). Mesmo molde das Revelações.
--   * Só o gatilho escreve a coluna: o cliente continua sem permissão de UPDATE/INSERT nela.
-- =============================================================================

alter table public.session_blocks add column revealed_at timestamptz;

comment on column public.session_blocks.revealed_at is
  'Hora em que o mestre liberou o trecho aos jogadores (nulo enquanto oculto). Preenchida por gatilho.';

-- Trechos liberados antes desta migração ficam com a coluna nula (nenhum dado existente é
-- alterado): os apps ordenam pela última alteração, e o gatilho guarda essa hora na próxima edição.
create function private.session_blocks_reveal_time()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.visibility = 'members' and (tg_op = 'INSERT' or old.visibility <> 'members') then
    new.revealed_at := now();
  elsif new.visibility <> 'members' then
    new.revealed_at := null;
  elsif tg_op = 'UPDATE' then
    new.revealed_at := coalesce(old.revealed_at, old.updated_at);
  end if;
  return new;
end;
$$;

revoke all on function private.session_blocks_reveal_time() from public, anon, authenticated;

create trigger session_blocks_reveal_time
  before insert or update on public.session_blocks
  for each row execute function private.session_blocks_reveal_time();

create index session_blocks_session_revealed_idx
  on public.session_blocks (session_id, revealed_at)
  where visibility = 'members';
