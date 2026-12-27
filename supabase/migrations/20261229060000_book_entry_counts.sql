-- =============================================================================
-- Codexveil — Contagem do conteúdo dos livros por tipo, com o acesso do próprio conteúdo
--
-- `book_packs.entry_counts` guardava, na linha que toda a mesa lê, quantas ameaças, missões e
-- páginas do mestre o livro tem. A contagem passa para `book_entry_counts`, uma linha por tipo, e
-- cada pessoa lê só as dos tipos que pode abrir (`private.can_read_book_entry`).
--
-- Esta migração só acrescenta: o site publicado continua lendo a coluna antiga. Depois que o site
-- novo estiver no ar, 20261229061000 esvazia a coluna e fecha a leitura dela.
-- =============================================================================

create table public.book_entry_counts (
  pack_id uuid not null references public.book_packs (id) on delete cascade,
  kind text not null check (char_length(kind) between 1 and 40),
  total integer not null check (total between 0 and 1000000),
  primary key (pack_id, kind)
);

alter table public.book_entry_counts enable row level security;

create policy "Quem lê o tipo de conteúdo vê a contagem dele"
  on public.book_entry_counts for select to authenticated
  using (
    -- `can_read_book_entry` também aceita o livro que empresta o conteúdo a outro exemplar.
    exists (select 1 from public.book_packs p where p.id = book_entry_counts.pack_id)
    and private.can_read_book_entry(pack_id, kind)
  );

revoke all on table public.book_entry_counts from anon, authenticated;
grant select on table public.book_entry_counts to authenticated;
grant all on table public.book_entry_counts to service_role;

create function private.store_book_entry_counts(p_pack_id uuid, p_counts jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.book_entry_counts c where c.pack_id = p_pack_id;
  insert into public.book_entry_counts (pack_id, kind, total)
  select p_pack_id, item.key, least((item.value #>> '{}')::numeric, 1000000)::integer
  from jsonb_each(p_counts) as item(key, value)
  where jsonb_typeof(item.value) = 'number'
    and (item.value #>> '{}')::numeric > 0
    and char_length(item.key) between 1 and 40;
$$;
revoke all on function private.store_book_entry_counts(uuid, jsonb) from public;

-- Os livros que já existem.
select private.store_book_entry_counts(p.id, p.entry_counts) from public.book_packs p;

create function private.book_packs_move_entry_counts()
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
  return new;
end;
$$;
revoke all on function private.book_packs_move_entry_counts() from public;

create trigger book_packs_move_entry_counts
  before insert or update of entry_counts on public.book_packs
  for each row execute function private.book_packs_move_entry_counts();

comment on table public.book_entry_counts is 'Quantas entradas de cada tipo o livro tem; a pessoa só vê os tipos que pode ler.';
