-- =============================================================================
-- Codexveil — Fecha a contagem antiga dos livros (segunda parte de 20261229060000)
--
-- Aplicar só depois que o site que lê `book_entry_counts` estiver no ar: o anterior mostra o
-- leitor de livros vazio sem a coluna preenchida.
--
--   * `book_packs.entry_counts` continua existindo, sempre vazia, para o app já instalado seguir
--     lendo a coluna. Quem grava nela (importação, atualização e volta de versão) alimenta a tabela.
--   * `entry_total`, `content_bytes` e `content_hash` deixam de ser lidos pelos clientes: o total
--     menos o que o jogador vê dava o mesmo número. Coluna nova em `book_packs` que o cliente
--     precise ler tem de entrar no `grant select` abaixo.
--   * Só as funções de importação gravam a contagem; o dono não a altera direto.
-- =============================================================================

create or replace function private.book_packs_move_entry_counts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Na inclusão o livro ainda não tem conteúdo: a contagem vem no fim da importação.
  if tg_op = 'UPDATE' then
    perform private.store_book_entry_counts(new.id, new.entry_counts);
  end if;
  new.entry_counts := '{}'::jsonb;
  return new;
end;
$$;

-- Refaz a cópia antes de esvaziar. A data de alteração do livro fica igual.
alter table public.book_packs disable trigger book_packs_move_entry_counts;
alter table public.book_packs disable trigger book_packs_set_updated_at;
select private.store_book_entry_counts(p.id, p.entry_counts)
  from public.book_packs p where p.entry_counts <> '{}'::jsonb;
update public.book_packs set entry_counts = '{}'::jsonb where entry_counts <> '{}'::jsonb;
alter table public.book_packs enable trigger book_packs_set_updated_at;
alter table public.book_packs enable trigger book_packs_move_entry_counts;

comment on column public.book_packs.entry_counts is 'Sempre vazia para quem lê (app antigo): a contagem fica em book_entry_counts.';

revoke select on table public.book_packs from authenticated;
grant select (
  id, owner_id, system_id, book_key, name, category, edition, origin, entry_counts, is_ready,
  created_at, updated_at, content_pack_id, parser_version, patch_version, data_version,
  held_parser_version, held_patch_version
) on table public.book_packs to authenticated;
revoke insert (entry_counts), update (entry_counts) on table public.book_packs from authenticated;
