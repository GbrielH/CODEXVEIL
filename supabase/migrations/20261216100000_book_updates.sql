-- =============================================================================
-- Livros importados: atualização automática sem reimportar
--
--   * `book-sources` (Storage, privado) + `book_sources`: o arquivo que a própria pessoa enviou.
--     Só ela lê; nem o mestre nem a mesa têm acesso.
--   * Versões em `book_packs`: `parser_version` (leitor do Codexveil), `patch_version` (errata) e
--     `data_version` (versão do conteúdo, mostrada à pessoa).
--   * Reprocessamento: o site ou o app, com a sessão do dono, lê o arquivo guardado com o leitor
--     novo e envia o resultado (begin → stage → commit). A troca é feita numa transação só.
--   * Errata (`book_patches`): só dados (números, listas e valores curtos; nunca texto corrido).
--     Nenhum usuário lê a tabela: o banco aplica nos livros prontos de quem já importou.
--   * `book_revisions`: o que mudou e como desfazer.
--
-- Estabilidade: o id do livro e as chaves (`kind` + `key`) das entradas nunca mudam, e uma
-- atualização nunca remove entradas. As fichas não são tocadas.
-- =============================================================================

alter table public.book_packs
  add column parser_version integer not null default 1 check (parser_version between 1 and 100000),
  add column patch_version integer not null default 0,
  add column data_version integer not null default 1,
  -- Versões desfeitas pela pessoa: a atualização automática espera uma versão mais nova que elas.
  add column held_parser_version integer,
  add column held_patch_version integer;

comment on column public.book_packs.parser_version is 'Versão do leitor de pacotes que gerou o conteúdo (BOOK_PARSER_VERSIONS).';
comment on column public.book_packs.patch_version is 'Última errata (book_patches.version) considerada neste livro.';
comment on column public.book_packs.data_version is 'Versão do conteúdo mostrada ao dono (book_revisions.version).';

-- -----------------------------------------------------------------------------
-- Conteúdo de livro pronto não é editável pela API
--
-- Livros idênticos dividem as mesmas entradas (content_pack_id), então a escrita direta do dono
-- alcançaria o livro de outra pessoa. O cliente só insere entradas, e só enquanto importa; tudo o
-- mais passa pelas funções deste arquivo, que separam o conteúdo antes de mudar.
-- -----------------------------------------------------------------------------
drop policy "Donos importam o conteúdo" on public.book_entries;
drop policy "Donos alteram o conteúdo" on public.book_entries;
drop policy "Donos removem o conteúdo" on public.book_entries;
revoke update, delete on table public.book_entries from authenticated;
-- O cliente também não marca nem desmarca o livro como pronto: só `finish_book_import`.
revoke insert (is_ready), update (is_ready) on table public.book_packs from authenticated;
alter table public.book_packs alter column is_ready set default false;

-- `volatile` de propósito: lê o estado atual do livro depois de o gatilho de contagem travar a
-- linha, e não o do início do comando. Assim um envio simultâneo ao fim da importação é recusado.
create function private.can_import_book_entries(p_pack_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  return exists (
    select 1 from public.book_packs p
    where p.id = p_pack_id and p.owner_id = (select auth.uid()) and not p.is_ready
  );
end;
$$;
revoke all on function private.can_import_book_entries(uuid) from public;
grant execute on function private.can_import_book_entries(uuid) to authenticated, service_role;

create policy "Donos enviam o conteúdo durante a importação"
  on public.book_entries for insert to authenticated
  with check (private.can_import_book_entries(pack_id));

-- -----------------------------------------------------------------------------
-- Arquivo original, privado de quem enviou
-- -----------------------------------------------------------------------------
create table public.book_sources (
  pack_id uuid primary key references public.book_packs (id) on delete cascade,
  path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 255),
  byte_size bigint not null check (byte_size > 0),
  sha256 text check (sha256 ~ '^[0-9a-f]{64}$'),
  -- true = livro importado antes desta função: arquivo remontado do conteúdo da própria conta.
  reconstructed boolean not null default false,
  created_at timestamptz not null default now()
);

comment on table public.book_sources is 'Arquivo enviado na importação (bucket privado book-sources). Só o dono do livro lê.';

alter table public.book_sources enable row level security;
create policy "Só o dono vê o arquivo do livro"
  on public.book_sources for select to authenticated
  using (private.owns_book_pack(pack_id));
create policy "O dono registra o arquivo do livro"
  on public.book_sources for insert to authenticated
  with check (
    private.owns_book_pack(pack_id)
    and path = (select auth.uid())::text || '/' || pack_id::text || '.json'
  );
revoke all on table public.book_sources from anon, authenticated;
grant select on table public.book_sources to authenticated;
grant insert (pack_id, path, file_name, byte_size, sha256, reconstructed)
  on table public.book_sources to authenticated;
grant all on table public.book_sources to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('book-sources', 'book-sources', false, 31457280, array['application/json'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Caminho: {user_id}/{pack_id}.json
create function private.is_own_book_source_path(p_name text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.json$'
    and split_part(p_name, '/', 1) = (select auth.uid())::text,
    false
  );
$$;

-- O envio exige também que o livro do caminho seja da pessoa.
create function private.can_upload_book_source(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_own_book_source_path(p_name) and exists (
    select 1 from public.book_packs p
    where p.owner_id = (select auth.uid())
      and p_name = p.owner_id::text || '/' || p.id::text || '.json'
  );
$$;
revoke all on function private.is_own_book_source_path(text) from public;
revoke all on function private.can_upload_book_source(text) from public;
grant execute on function private.is_own_book_source_path(text) to authenticated, service_role;
grant execute on function private.can_upload_book_source(text) to authenticated, service_role;

create policy "Livros: só o dono lê o arquivo"
  on storage.objects for select to authenticated
  using (bucket_id = 'book-sources' and private.is_own_book_source_path(name));
create policy "Livros: o dono envia o arquivo do próprio livro"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'book-sources' and private.can_upload_book_source(name));
create policy "Livros: o dono apaga o arquivo"
  on storage.objects for delete to authenticated
  using (bucket_id = 'book-sources' and private.is_own_book_source_path(name));

-- Arquivos de livros removidos e de contas excluídas (Edge Function `cleanup-orphans`).
create function public.list_orphan_book_sources(p_min_age_hours integer default 24, p_limit integer default 1000)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'book-sources'
    and o.created_at < now() - make_interval(hours => greatest(p_min_age_hours, 1))
    and not exists (select 1 from public.book_sources s where s.path = o.name)
  order by o.created_at
  limit least(greatest(p_limit, 1), 1000);
$$;
revoke all on function public.list_orphan_book_sources(integer, integer) from public, anon, authenticated;
grant execute on function public.list_orphan_book_sources(integer, integer) to service_role;

-- -----------------------------------------------------------------------------
-- Errata: só dados
-- -----------------------------------------------------------------------------

-- Número, booleano, nulo ou texto curto (até 40 caracteres e 6 palavras), também dentro de
-- listas e objetos pequenos. Texto corrido do livro não passa.
create function private.is_structural_value(p_value jsonb, p_depth integer default 0)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_text text;
begin
  if p_value is null or p_depth > 4 or octet_length(p_value::text) > 1000 then
    return false;
  end if;
  case jsonb_typeof(p_value)
    when 'string' then
      v_text := p_value #>> '{}';
      return char_length(v_text) <= 40
        and v_text !~ '[\n\r]'
        and coalesce(array_length(regexp_split_to_array(btrim(v_text), '\s+'), 1), 0) <= 6;
    when 'array' then
      return not exists (
        select 1 from jsonb_array_elements(p_value) as item(value)
        where not private.is_structural_value(item.value, p_depth + 1)
      );
    when 'object' then
      return not exists (
        select 1 from jsonb_each(p_value) as item(key, value)
        where not private.is_structural_value(item.value, p_depth + 1)
          or (
            jsonb_typeof(item.value) <> 'number'
            and item.key in ('text', 'summary', 'description', 'lore', 'body')
          )
      );
    else
      return true;
  end case;
end;
$$;

-- [{ "kind": "monster", "key": "golem-teste", "path": ["hitPoints"], "from": null, "to": 60 }]
create function private.is_valid_book_patch(p_ops jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_op jsonb;
begin
  if jsonb_typeof(p_ops) is distinct from 'array' then
    return false;
  end if;
  if jsonb_array_length(p_ops) not between 1 and 500 then
    return false;
  end if;
  for v_op in select value from jsonb_array_elements(p_ops) loop
    if jsonb_typeof(v_op) is distinct from 'object' then
      return false;
    end if;
    if jsonb_typeof(v_op -> 'kind') is distinct from 'string'
      or jsonb_typeof(v_op -> 'key') is distinct from 'string'
      or jsonb_typeof(v_op -> 'path') is distinct from 'array'
      or not (v_op ? 'from' and v_op ? 'to') then
      return false;
    end if;
    if v_op ->> 'kind' = 'section'
      or jsonb_array_length(v_op -> 'path') not between 1 and 8
      or exists (
        select 1 from jsonb_array_elements(v_op -> 'path') as segment(value)
        where jsonb_typeof(segment.value) <> 'string'
          or segment.value #>> '{}' in ('text', 'summary', 'description', 'lore', 'body')
      )
      or not private.is_structural_value(v_op -> 'from')
      or not private.is_structural_value(v_op -> 'to') then
      return false;
    end if;
  end loop;
  return true;
end;
$$;
revoke all on function private.is_structural_value(jsonb, integer) from public;
revoke all on function private.is_valid_book_patch(jsonb) from public;

create table public.book_patches (
  system_id text not null references public.rpg_systems (id),
  book_key text not null,
  version integer not null check (version >= 1),
  -- Resumo escrito pelo responsável, mostrado a quem recebe (nunca trecho do livro).
  note text not null check (char_length(note) between 1 and 160 and private.is_single_line(note)),
  ops jsonb not null check (private.is_valid_book_patch(ops)),
  created_at timestamptz not null default now(),
  primary key (system_id, book_key, version)
);
comment on table public.book_patches is
  'Errata estrutural por livro. Sem acesso para usuários: o banco aplica nos livros de quem já importou.';
alter table public.book_patches enable row level security;
revoke all on table public.book_patches from anon, authenticated, service_role;
grant select on table public.book_patches to service_role;

-- -----------------------------------------------------------------------------
-- Histórico
-- -----------------------------------------------------------------------------
create table public.book_revisions (
  id uuid primary key default gen_random_uuid(),
  pack_id uuid not null references public.book_packs (id) on delete cascade,
  version integer not null,
  from_version integer not null,
  reason text not null check (reason in ('parser', 'patch')),
  from_parser_version integer not null,
  to_parser_version integer not null,
  from_patch_version integer not null,
  to_patch_version integer not null,
  -- { added, changed, kept, notes: [texto], items: [{ kind, key, name, isNew, fields: [{ field, from?, to? }] }] }
  summary jsonb not null,
  -- Só as revisões mais recentes guardam as entradas anteriores.
  undoable boolean not null default true,
  undone_at timestamptz,
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (pack_id, version)
);
comment on table public.book_revisions is 'Atualizações automáticas de cada livro (só o dono lê).';
alter table public.book_revisions enable row level security;
create policy "Só o dono vê o histórico do livro"
  on public.book_revisions for select to authenticated
  using (private.owns_book_pack(pack_id));
revoke all on table public.book_revisions from anon, authenticated;
grant select on table public.book_revisions to authenticated;
grant all on table public.book_revisions to service_role;

-- Entradas como estavam antes da revisão (data nulo = a entrada não existia).
create table private.book_revision_undo (
  revision_id uuid not null references public.book_revisions (id) on delete cascade,
  kind text not null,
  key text not null,
  name text,
  data jsonb,
  primary key (revision_id, kind, key)
);

-- Reprocessamento em andamento e as entradas recebidas.
create table private.book_update_jobs (
  token uuid primary key default gen_random_uuid(),
  pack_id uuid not null unique references public.book_packs (id) on delete cascade,
  parser_version integer not null,
  started_at timestamptz not null default now()
);
create table private.book_update_entries (
  token uuid not null,
  pack_id uuid not null references public.book_packs (id) on delete cascade,
  kind text not null,
  key text not null,
  name text not null,
  data jsonb not null,
  sort_order integer not null,
  primary key (token, kind, key)
);
create index book_update_entries_pack_idx on private.book_update_entries (pack_id);
alter table private.book_revision_undo enable row level security;
alter table private.book_update_jobs enable row level security;
alter table private.book_update_entries enable row level security;

-- -----------------------------------------------------------------------------
-- Funções internas
-- -----------------------------------------------------------------------------

-- Os contadores por linha (20261018140000_book_packs) tornam lenta a cópia de um livro inteiro. As
-- funções internas abaixo ligam `codexveil.book_copy` na transação e acertam os totais de uma vez;
-- a API não permite que um cliente mude essa configuração.
create or replace function private.book_entries_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_size bigint := pg_column_size(new.data) + octet_length(new.name);
  v_delta bigint := v_size;
  v_pack public.book_packs%rowtype;
begin
  if current_setting('codexveil.book_copy', true) = '1' then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    v_delta := v_size - (pg_column_size(old.data) + octet_length(old.name));
  end if;
  update public.book_packs p
     set content_bytes = p.content_bytes + v_delta,
         entry_total = p.entry_total + (case when tg_op = 'INSERT' then 1 else 0 end)
   where p.id = new.pack_id
  returning p.* into v_pack;
  if v_pack.entry_total > 6000 then
    perform private.raise_limit_reached('maxBookEntries');
  end if;
  if v_pack.content_bytes > 25 * 1024 * 1024 then
    perform private.raise_limit_reached('maxBookBytes');
  end if;
  if v_delta > 0 and (
    select coalesce(sum(p.content_bytes), 0) from public.book_packs p where p.owner_id = v_pack.owner_id
  ) > 60 * 1024 * 1024 then
    perform private.raise_limit_reached('maxBookStorage');
  end if;
  return new;
end;
$$;

create or replace function private.book_entries_after_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('codexveil.book_copy', true) = '1' then
    return old;
  end if;
  -- Ao apagar o livro inteiro (cascata), a linha do livro já não existe e nada muda.
  update public.book_packs p
     set content_bytes = greatest(0, p.content_bytes - (pg_column_size(old.data) + octet_length(old.name))),
         entry_total = greatest(0, p.entry_total - 1)
   where p.id = old.pack_id;
  return old;
end;
$$;

-- Trava o livro (e, antes, todos os exemplares do mesmo livro: eles podem dividir o conteúdo).
create function private.lock_book_pack(p_pack_id uuid)
returns public.book_packs
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack public.book_packs%rowtype;
begin
  select * into v_pack from public.book_packs where id = p_pack_id;
  if v_pack.id is null then
    raise exception 'Livro não encontrado.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(
    hashtextextended('codexveil:book:' || v_pack.system_id || ':' || v_pack.book_key, 0)
  );
  select * into v_pack from public.book_packs where id = p_pack_id for update;
  if v_pack.id is null then
    raise exception 'Livro não encontrado.' using errcode = '42501';
  end if;
  return v_pack;
end;
$$;

-- Separa o livro de uma cópia compartilhada (content_pack_id) antes de mudar o conteúdo: a
-- atualização ou a volta de versão de uma pessoa nunca altera o livro de outra.
create function private.detach_book_content(p_pack_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack public.book_packs%rowtype;
  v_source uuid;
begin
  select * into v_pack from public.book_packs where id = p_pack_id;
  v_source := v_pack.content_pack_id;
  if v_source is null then
    select p.id into v_source from public.book_packs p
      where p.content_pack_id = p_pack_id order by p.created_at limit 1;
    if v_source is null then
      return;
    end if;
    -- Outros usam o conteúdo guardado aqui: ele passa para um deles.
    update public.book_entries set pack_id = v_source where pack_id = p_pack_id;
    update public.book_packs
       set content_pack_id = null, content_hash = v_pack.content_hash,
           entry_total = v_pack.entry_total, content_bytes = v_pack.content_bytes
     where id = v_source;
    update public.book_packs set content_pack_id = v_source
     where content_pack_id = p_pack_id and id <> v_source;
  end if;
  update public.book_packs
     set content_pack_id = null,
         (entry_total, content_bytes) = (
           select p.entry_total, p.content_bytes from public.book_packs p where p.id = v_source
         )
   where id = p_pack_id;
  perform set_config('codexveil.book_copy', '1', true);
  insert into public.book_entries (pack_id, kind, key, name, data, sort_order)
  select p_pack_id, e.kind, e.key, e.name, e.data, e.sort_order
    from public.book_entries e where e.pack_id = v_source;
  perform set_config('codexveil.book_copy', '', true);
end;
$$;

-- Depois de mudar o conteúdo: refaz a contagem por tipo e volta a dividir conteúdo idêntico.
create function private.settle_book_content(p_pack_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.book_packs
     set entry_counts = coalesce((
       select jsonb_object_agg(c.kind, c.total)
       from (
         select e.kind, count(*) as total from public.book_entries e
         where e.pack_id = p_pack_id group by e.kind
       ) c
     ), '{}'::jsonb)
   where id = p_pack_id;
  -- Se ligar a outro exemplar, a função zera os totais depois de apagar a cópia.
  perform set_config('codexveil.book_copy', '1', true);
  perform private.link_duplicate_book_content(p_pack_id);
  perform set_config('codexveil.book_copy', '', true);
end;
$$;

-- Aplica as erratas (p_after, p_until] sobre as entradas em preparação do `p_token`, trazendo do
-- livro as que faltarem. Cada correção só vale se o valor atual for o esperado (`from`).
create function private.stage_book_patches(
  p_token uuid, p_pack public.book_packs, p_after integer, p_until integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_op jsonb;
  v_path text[];
begin
  insert into private.book_update_entries (token, pack_id, kind, key, name, data, sort_order)
  select distinct on (e.kind, e.key) p_token, p_pack.id, e.kind, e.key, e.name, e.data, e.sort_order
    from public.book_patches t
    cross join lateral jsonb_array_elements(t.ops) as op(value)
    join public.book_entries e
      on e.pack_id = coalesce(p_pack.content_pack_id, p_pack.id)
      and e.kind = op.value ->> 'kind' and e.key = op.value ->> 'key'
   where t.system_id = p_pack.system_id and t.book_key = p_pack.book_key
     and t.version > p_after and t.version <= p_until
  on conflict do nothing;

  for v_op in
    select op.value
      from public.book_patches t
      cross join lateral jsonb_array_elements(t.ops) with ordinality as op(value, position)
     where t.system_id = p_pack.system_id and t.book_key = p_pack.book_key
       and t.version > p_after and t.version <= p_until
     order by t.version, op.position
  loop
    v_path := array(select jsonb_array_elements_text(v_op -> 'path'));
    update private.book_update_entries s
       set data = jsonb_set(s.data, v_path, v_op -> 'to', true)
     where s.token = p_token
       and s.kind = v_op ->> 'kind' and s.key = v_op ->> 'key'
       and coalesce(s.data #> v_path, 'null'::jsonb) = v_op -> 'from';
  end loop;
end;
$$;

-- Troca o conteúdo pelas entradas em preparação, guardando como desfazer. Devolve a revisão, ou
-- null se nada mudou (as versões avançam mesmo assim).
create function private.apply_book_staging(
  p_token uuid, p_pack public.book_packs, p_reason text, p_parser integer, p_patch integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_content uuid := coalesce(p_pack.content_pack_id, p_pack.id);
  v_kept integer := 0;
  v_summary jsonb;
  v_revision uuid;
  v_version integer;
begin
  if p_reason = 'parser' then
    select count(*) into v_kept from public.book_entries e
     where e.pack_id = v_content
       and not exists (
         select 1 from private.book_update_entries s
         where s.token = p_token and s.kind = e.kind and s.key = e.key
       );
  end if;
  delete from private.book_update_entries s
   using public.book_entries e
   where s.token = p_token and e.pack_id = v_content and e.kind = s.kind and e.key = s.key
     and e.name = s.name and e.data = s.data;

  if not exists (select 1 from private.book_update_entries where token = p_token) then
    update public.book_packs set parser_version = p_parser, patch_version = p_patch
     where id = p_pack.id;
    return null;
  end if;

  with diff as (
    select s.kind, s.key, s.name, s.sort_order, s.data as new_data,
           e.data as old_data, e.name as old_name, e.id is null as is_new
      from private.book_update_entries s
      left join public.book_entries e
        on e.pack_id = v_content and e.kind = s.kind and e.key = s.key
     where s.token = p_token
  ), listed as (
    select d.kind, d.key, d.name, d.is_new,
           row_number() over (order by d.is_new, d.sort_order, d.kind, d.key) as position,
           case when d.is_new then '[]'::jsonb else (
             select coalesce(jsonb_agg(
               case when coalesce(jsonb_typeof(d.old_data -> f.field), 'null') in ('number', 'null')
                     and coalesce(jsonb_typeof(d.new_data -> f.field), 'null') in ('number', 'null')
                 then jsonb_build_object(
                   'field', f.field, 'from', d.old_data -> f.field, 'to', d.new_data -> f.field)
                 else jsonb_build_object('field', f.field)
               end order by f.field), '[]'::jsonb)
             from (
               select jsonb_object_keys(d.old_data) as field
               union select jsonb_object_keys(d.new_data)
             ) f
             where d.old_data -> f.field is distinct from d.new_data -> f.field
           ) || case when d.old_name <> d.name then '[{"field":"name"}]'::jsonb else '[]'::jsonb end
           end as fields
      from diff d
  )
  select jsonb_build_object(
    'added', count(*) filter (where l.is_new),
    'changed', count(*) filter (where not l.is_new),
    'kept', v_kept,
    'notes', coalesce((
      select jsonb_agg(t.note order by t.version) from public.book_patches t
       where t.system_id = p_pack.system_id and t.book_key = p_pack.book_key
         and t.version > p_pack.patch_version and t.version <= p_patch
    ), '[]'::jsonb),
    'items', coalesce(jsonb_agg(jsonb_build_object(
      'kind', l.kind, 'key', l.key, 'name', l.name, 'isNew', l.is_new, 'fields', l.fields
    ) order by l.position) filter (where l.position <= 40), '[]'::jsonb)
  ) into v_summary from listed l;

  select greatest(coalesce(max(r.version), 1), p_pack.data_version) + 1 into v_version
    from public.book_revisions r where r.pack_id = p_pack.id;
  insert into public.book_revisions (
    pack_id, version, from_version, reason, from_parser_version, to_parser_version,
    from_patch_version, to_patch_version, summary
  ) values (
    p_pack.id, v_version, p_pack.data_version, p_reason, p_pack.parser_version, p_parser,
    p_pack.patch_version, p_patch, v_summary
  ) returning id into v_revision;
  insert into private.book_revision_undo (revision_id, kind, key, name, data)
  select v_revision, s.kind, s.key, e.name, e.data
    from private.book_update_entries s
    left join public.book_entries e
      on e.pack_id = v_content and e.kind = s.kind and e.key = s.key
   where s.token = p_token;

  perform private.detach_book_content(p_pack.id);
  update public.book_entries e set name = s.name, data = s.data
    from private.book_update_entries s
   where s.token = p_token and e.pack_id = p_pack.id and e.kind = s.kind and e.key = s.key;
  insert into public.book_entries (pack_id, kind, key, name, data, sort_order)
  select p_pack.id, s.kind, s.key, s.name, s.data, s.sort_order
    from private.book_update_entries s
   where s.token = p_token
     and not exists (
       select 1 from public.book_entries e
       where e.pack_id = p_pack.id and e.kind = s.kind and e.key = s.key
     );
  delete from private.book_update_entries where token = p_token;
  update public.book_packs
     set parser_version = p_parser, patch_version = p_patch, data_version = v_version
   where id = p_pack.id;
  perform private.settle_book_content(p_pack.id);

  -- Dá para voltar até três versões; as mais antigas ficam só como histórico.
  update public.book_revisions r set undoable = false
   where r.pack_id = p_pack.id and r.undoable
     and r.id not in (
       select x.id from public.book_revisions x
       where x.pack_id = p_pack.id and x.undone_at is null order by x.version desc limit 3
     );
  delete from private.book_revision_undo u using public.book_revisions r
   where r.id = u.revision_id and r.pack_id = p_pack.id and not r.undoable;
  return v_revision;
end;
$$;

-- Errata que vale para o livro agora (respeita a versão desfeita pela pessoa).
create function private.target_book_patch(p_pack public.book_packs)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when latest.version <= greatest(p_pack.patch_version, coalesce(p_pack.held_patch_version, 0))
      then p_pack.patch_version
    else latest.version end
  from (
    select coalesce(max(t.version), 0) as version from public.book_patches t
    where t.system_id = p_pack.system_id and t.book_key = p_pack.book_key
  ) latest;
$$;

create function private.apply_book_patches(p_pack_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack public.book_packs%rowtype;
  v_target integer;
  v_token uuid := gen_random_uuid();
begin
  v_pack := private.lock_book_pack(p_pack_id);
  v_target := private.target_book_patch(v_pack);
  if not v_pack.is_ready or v_target = v_pack.patch_version then
    return null;
  end if;
  perform private.stage_book_patches(v_token, v_pack, v_pack.patch_version, v_target);
  update public.book_packs set held_patch_version = null where id = p_pack_id;
  return private.apply_book_staging(v_token, v_pack, 'patch', v_pack.parser_version, v_target);
end;
$$;

revoke all on function private.lock_book_pack(uuid) from public;
revoke all on function private.detach_book_content(uuid) from public;
revoke all on function private.settle_book_content(uuid) from public;
revoke all on function private.stage_book_patches(uuid, public.book_packs, integer, integer) from public;
revoke all on function private.apply_book_staging(uuid, public.book_packs, text, integer, integer) from public;
revoke all on function private.target_book_patch(public.book_packs) from public;
revoke all on function private.apply_book_patches(uuid) from public;

-- -----------------------------------------------------------------------------
-- Importação: grava a versão do leitor e já entra com a errata publicada
-- -----------------------------------------------------------------------------
drop function public.finish_book_import(uuid, jsonb);
create function public.finish_book_import(
  p_pack_id uuid, p_entry_counts jsonb, p_parser_version integer default 1
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack public.book_packs%rowtype;
  v_token uuid := gen_random_uuid();
  v_target integer;
begin
  if not private.owns_book_pack(p_pack_id) then
    raise exception 'Livro não encontrado.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_entry_counts) is distinct from 'object' or pg_column_size(p_entry_counts) > 2048 then
    raise exception 'Contagem inválida.' using errcode = '22023';
  end if;
  v_pack := private.lock_book_pack(p_pack_id);
  if v_pack.is_ready then
    return;
  end if;
  v_target := private.target_book_patch(v_pack);
  if v_target > v_pack.patch_version then
    perform private.stage_book_patches(v_token, v_pack, v_pack.patch_version, v_target);
    update public.book_entries e set data = s.data
      from private.book_update_entries s
     where s.token = v_token and e.pack_id = p_pack_id and e.kind = s.kind and e.key = s.key
       and e.data <> s.data;
    delete from private.book_update_entries where token = v_token;
  end if;
  update public.book_packs
     set entry_counts = p_entry_counts, parser_version = p_parser_version, patch_version = v_target
   where id = p_pack_id;
  perform private.link_duplicate_book_content(p_pack_id);
  update public.book_packs set is_ready = true where id = p_pack_id;
end;
$$;
revoke all on function public.finish_book_import(uuid, jsonb, integer) from public, anon;
grant execute on function public.finish_book_import(uuid, jsonb, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- Reprocessamento pelo dono (site ou app)
-- -----------------------------------------------------------------------------

-- Começa a atualização. Null = nada a fazer (já está em dia, a versão foi desfeita pela pessoa ou
-- outro aparelho está atualizando).
create function public.begin_book_update(p_pack_id uuid, p_parser_version integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack public.book_packs%rowtype;
  v_token uuid;
begin
  if not private.owns_book_pack(p_pack_id) then
    raise exception 'Livro não encontrado.' using errcode = '42501';
  end if;
  v_pack := private.lock_book_pack(p_pack_id);
  if not v_pack.is_ready
    or p_parser_version is null or p_parser_version > 100000
    or p_parser_version <= greatest(v_pack.parser_version, coalesce(v_pack.held_parser_version, 0))
    or exists (
      select 1 from private.book_update_jobs j
      where j.pack_id = p_pack_id and j.started_at > now() - interval '10 minutes'
    ) then
    return null;
  end if;
  delete from private.book_update_entries s using private.book_update_jobs j
   where j.pack_id = p_pack_id and s.token = j.token;
  delete from private.book_update_jobs where pack_id = p_pack_id;
  insert into private.book_update_jobs (pack_id, parser_version)
  values (p_pack_id, p_parser_version) returning token into v_token;
  return v_token;
end;
$$;

-- Lote de entradas: [{ kind, key, name, data, sort_order }].
create function public.stage_book_update(p_token uuid, p_entries jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack_id uuid;
begin
  select j.pack_id into v_pack_id from private.book_update_jobs j where j.token = p_token for update;
  if v_pack_id is null or not private.owns_book_pack(v_pack_id) then
    raise exception 'Atualização não encontrada.' using errcode = '42501';
  end if;
  insert into private.book_update_entries (token, pack_id, kind, key, name, data, sort_order)
  select p_token, v_pack_id, e.kind, e.key, e.name, e.data, e.sort_order
    from jsonb_to_recordset(p_entries)
      as e(kind text, key text, name text, data jsonb, sort_order integer);
  if (select count(*) from private.book_update_entries s where s.token = p_token) > 6000 then
    perform private.raise_limit_reached('maxBookEntries');
  end if;
end;
$$;

create function public.cancel_book_update(p_token uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from private.book_update_jobs j
    where j.token = p_token and private.owns_book_pack(j.pack_id)
  ) then
    delete from private.book_update_entries where token = p_token;
    delete from private.book_update_jobs where token = p_token;
  end if;
end;
$$;

-- Troca o conteúdo numa transação só. Devolve a revisão (null = o resultado é igual ao atual).
create function public.commit_book_update(p_token uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job private.book_update_jobs%rowtype;
  v_pack public.book_packs%rowtype;
  v_target integer;
begin
  select * into v_job from private.book_update_jobs j where j.token = p_token;
  if v_job.token is null or not private.owns_book_pack(v_job.pack_id) then
    raise exception 'Atualização não encontrada.' using errcode = '42501';
  end if;
  if not exists (select 1 from private.book_update_entries s where s.token = p_token) then
    raise exception 'A atualização não trouxe conteúdo.' using errcode = '22023';
  end if;
  v_pack := private.lock_book_pack(v_job.pack_id);
  delete from private.book_update_jobs where token = p_token;
  if not found then
    raise exception 'Atualização não encontrada.' using errcode = '42501';
  end if;
  v_target := private.target_book_patch(v_pack);
  -- O arquivo original não tem a errata: ela é reaplicada por cima do resultado novo.
  perform private.stage_book_patches(p_token, v_pack, 0, v_target);
  update public.book_packs
     set held_parser_version = null,
         held_patch_version = case when v_target > v_pack.patch_version then null else held_patch_version end
   where id = v_pack.id;
  return private.apply_book_staging(p_token, v_pack, 'parser', v_job.parser_version, v_target);
end;
$$;

-- Errata pendente nos livros da própria pessoa (a publicação já aplica; aqui entra o que faltou).
create function public.apply_my_book_patches()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack public.book_packs%rowtype;
  v_total integer := 0;
begin
  for v_pack in
    select * from public.book_packs p
    where p.owner_id = (select auth.uid()) and p.is_ready order by p.system_id, p.book_key
  loop
    if private.target_book_patch(v_pack) > v_pack.patch_version
      and private.apply_book_patches(v_pack.id) is not null then
      v_total := v_total + 1;
    end if;
  end loop;
  return v_total;
end;
$$;

-- Volta a última atualização do livro. Ela não é reaplicada sozinha: só uma versão mais nova (ou
-- `resume_book_updates`) volta a atualizar.
create function public.rollback_book_update(p_pack_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack public.book_packs%rowtype;
  v_revision public.book_revisions%rowtype;
begin
  if not private.owns_book_pack(p_pack_id) then
    raise exception 'Livro não encontrado.' using errcode = '42501';
  end if;
  v_pack := private.lock_book_pack(p_pack_id);
  select * into v_revision from public.book_revisions r
   where r.pack_id = p_pack_id and r.undone_at is null order by r.version desc limit 1;
  if v_revision.id is null or not v_revision.undoable then
    raise exception 'Não há versão anterior guardada deste livro.' using errcode = '22023';
  end if;
  perform private.detach_book_content(p_pack_id);
  delete from public.book_entries e using private.book_revision_undo u
   where u.revision_id = v_revision.id and u.data is null
     and e.pack_id = p_pack_id and e.kind = u.kind and e.key = u.key;
  update public.book_entries e set name = u.name, data = u.data
    from private.book_revision_undo u
   where u.revision_id = v_revision.id and u.data is not null
     and e.pack_id = p_pack_id and e.kind = u.kind and e.key = u.key;
  delete from private.book_revision_undo where revision_id = v_revision.id;
  update public.book_revisions
     set undone_at = now(), undoable = false, seen_at = coalesce(seen_at, now())
   where id = v_revision.id;
  update public.book_packs
     set parser_version = v_revision.from_parser_version,
         patch_version = v_revision.from_patch_version,
         data_version = v_revision.from_version,
         held_parser_version = case when v_revision.to_parser_version > v_revision.from_parser_version
           then greatest(v_revision.to_parser_version, held_parser_version) else held_parser_version end,
         held_patch_version = case when v_revision.to_patch_version > v_revision.from_patch_version
           then greatest(v_revision.to_patch_version, held_patch_version) else held_patch_version end
   where id = p_pack_id;
  perform private.settle_book_content(p_pack_id);
  return v_revision.from_version;
end;
$$;

-- Aceita de novo as atualizações desfeitas (a errata entra já; o leitor, na próxima passada).
create function public.resume_book_updates(p_pack_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.owns_book_pack(p_pack_id) then
    raise exception 'Livro não encontrado.' using errcode = '42501';
  end if;
  perform private.lock_book_pack(p_pack_id);
  update public.book_packs set held_parser_version = null, held_patch_version = null
   where id = p_pack_id;
  perform private.apply_book_patches(p_pack_id);
end;
$$;

create function public.mark_book_updates_seen()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.book_revisions r set seen_at = now()
    from public.book_packs p
   where p.id = r.pack_id and p.owner_id = (select auth.uid()) and r.seen_at is null;
$$;

revoke all on function public.begin_book_update(uuid, integer) from public, anon;
revoke all on function public.stage_book_update(uuid, jsonb) from public, anon;
revoke all on function public.cancel_book_update(uuid) from public, anon;
revoke all on function public.commit_book_update(uuid) from public, anon;
revoke all on function public.apply_my_book_patches() from public, anon;
revoke all on function public.rollback_book_update(uuid) from public, anon;
revoke all on function public.resume_book_updates(uuid) from public, anon;
revoke all on function public.mark_book_updates_seen() from public, anon;
grant execute on function public.begin_book_update(uuid, integer) to authenticated;
grant execute on function public.stage_book_update(uuid, jsonb) to authenticated;
grant execute on function public.cancel_book_update(uuid) to authenticated;
grant execute on function public.commit_book_update(uuid) to authenticated;
grant execute on function public.apply_my_book_patches() to authenticated;
grant execute on function public.rollback_book_update(uuid) to authenticated;
grant execute on function public.resume_book_updates(uuid) to authenticated;
grant execute on function public.mark_book_updates_seen() to authenticated;

-- -----------------------------------------------------------------------------
-- Publicação da errata (só service_role; scripts/books/patch.mjs)
-- -----------------------------------------------------------------------------

-- Grava a errata e devolve os livros a atualizar (cada um numa chamada: um erro não para os outros).
create function public.publish_book_patch(p_system_id text, p_book_key text, p_note text, p_ops jsonb)
returns setof uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('codexveil:book:' || p_system_id || ':' || p_book_key, 0));
  insert into public.book_patches (system_id, book_key, version, note, ops)
  select p_system_id, p_book_key, coalesce(max(t.version), 0) + 1, p_note, p_ops
    from public.book_patches t where t.system_id = p_system_id and t.book_key = p_book_key;
  return query
    select p.id from public.book_packs p
    where p.system_id = p_system_id and p.book_key = p_book_key and p.is_ready order by p.created_at;
end;
$$;

create function public.apply_book_patches_to(p_pack_id uuid)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.apply_book_patches(p_pack_id);
$$;
revoke all on function public.publish_book_patch(text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.apply_book_patches_to(uuid) from public, anon, authenticated;
grant execute on function public.publish_book_patch(text, text, text, jsonb) to service_role;
grant execute on function public.apply_book_patches_to(uuid) to service_role;
