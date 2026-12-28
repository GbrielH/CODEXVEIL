-- =============================================================================
-- Livros importados: a versão nova chega a quem já importou (2026-12-27)
--
-- Regra do responsável: quem já enviou o livro uma vez, mesmo num arquivo antigo, provou que o
-- tem. Quando o Codexveil publica um arquivo melhor, a conta dessa pessoa atualiza sozinha. Quem
-- nunca enviou continua precisando enviar a primeira vez.
--
--   * `private.book_editions` / `book_edition_entries`: o conteúdo mais novo de cada livro, uma
--     versão só. Nenhum usuário lê estas tabelas; o banco copia para o livro de quem já importou.
--   * Só publicam uma edição o `service_role` (scripts/books/patch.mjs) e a conta de criador, ao
--     importar um arquivo que tenha tudo o que a edição atual tem. O arquivo de outra pessoa nunca
--     altera o livro de ninguém.
--   * Prova (`private.proves_book_ownership`): saber o id do livro não basta. A maior parte do que
--     a pessoa enviou precisa existir na edição, com o mesmo texto.
--   * Vale o que já valia: id e chaves não mudam, nada é removido, as fichas não são tocadas e a
--     pessoa pode voltar a versão (`rollback_book_update`).
-- =============================================================================

create table private.book_editions (
  system_id text not null references public.rpg_systems (id),
  book_key text not null,
  version integer not null check (version >= 1),
  -- Escrita pelo responsável e mostrada a quem recebe (nunca trecho do livro).
  note text not null check (char_length(note) between 1 and 160 and private.is_single_line(note)),
  parser_version integer not null check (parser_version between 1 and 100000),
  entry_total integer not null check (entry_total between 1 and 6000),
  published_at timestamptz not null default now(),
  primary key (system_id, book_key)
);
create table private.book_edition_entries (
  system_id text not null,
  book_key text not null,
  kind text not null,
  key text not null,
  name text not null,
  data jsonb not null,
  sort_order integer not null,
  primary key (system_id, book_key, kind, key),
  foreign key (system_id, book_key) references private.book_editions (system_id, book_key)
    on delete cascade
);
alter table private.book_editions enable row level security;
alter table private.book_edition_entries enable row level security;
revoke all on table private.book_editions from public, anon, authenticated;
revoke all on table private.book_edition_entries from public, anon, authenticated;

alter table public.book_packs
  add column edition_version integer not null default 0,
  add column edition_checked_version integer not null default 0,
  add column held_edition_version integer;
comment on column public.book_packs.edition_version is 'Edição publicada (private.book_editions) aplicada neste livro; 0 = nenhuma.';
comment on column public.book_packs.edition_checked_version is 'Última edição avaliada, aplicada ou não (evita repetir a conferência a cada visita).';
comment on column public.book_packs.held_edition_version is 'Edição desfeita pela pessoa; só uma mais nova volta a entrar.';
grant select (held_edition_version) on table public.book_packs to authenticated;
-- Só as funções deste arquivo gravam as versões.
revoke insert (edition_version, edition_checked_version, held_edition_version),
  update (edition_version, edition_checked_version, held_edition_version)
  on table public.book_packs from authenticated;

alter table public.book_revisions
  add column from_edition_version integer not null default 0,
  add column to_edition_version integer not null default 0,
  drop constraint book_revisions_reason_check,
  add constraint book_revisions_reason_check check (reason in ('parser', 'patch', 'edition'));

-- -----------------------------------------------------------------------------
-- Prova de que a pessoa enviou o livro de verdade
-- -----------------------------------------------------------------------------

-- Textos corridos da entrada, sem diferença de espaços (o leitor antigo pode ter outros campos).
create function private.book_entry_prose(p_data jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select string_agg(t.prose, '|' order by t.prose)
  from (
    select btrim(regexp_replace(v.value #>> '{}', '\s+', ' ', 'g')) as prose
    from jsonb_path_query(p_data, 'strict $.** ? (@.type() == "string")') as v(value)
  ) t
  where char_length(t.prose) >= 80;
$$;

-- 80% das entradas da pessoa existem na edição; metade delas, e pelo menos 40 (num livro pequeno,
-- metade da edição), tem o mesmo conteúdo ou o mesmo texto corrido.
create function private.proves_book_ownership(p_pack public.book_packs)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with matched as (
    select d.key is not null as hit,
           coalesce(d.name = e.name and (
             d.data = e.data or private.book_entry_prose(d.data) = private.book_entry_prose(e.data)
           ), false) as same
      from public.book_entries e
      left join private.book_edition_entries d
        on d.system_id = p_pack.system_id and d.book_key = p_pack.book_key
        and d.kind = e.kind and d.key = e.key
     where e.pack_id = coalesce(p_pack.content_pack_id, p_pack.id)
  )
  select coalesce(
    count(*) filter (where m.hit) >= count(*) * 0.8
    and count(*) filter (where m.same) >= count(*) * 0.5
    and count(*) filter (where m.same) >= least(40, ceil((
      select d.entry_total from private.book_editions d
      where d.system_id = p_pack.system_id and d.book_key = p_pack.book_key
    ) * 0.5)), false)
  from matched m;
$$;

-- -----------------------------------------------------------------------------
-- Aplicar a edição
-- -----------------------------------------------------------------------------
create function private.has_new_book_edition(p_pack public.book_packs)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.book_editions d
    where d.system_id = p_pack.system_id and d.book_key = p_pack.book_key
      and d.version > greatest(
        p_pack.edition_version, p_pack.edition_checked_version,
        coalesce(p_pack.held_edition_version, 0))
  );
$$;

-- Quantas entradas da edição faltam no livro, e quantas do livro não estão nela.
create function private.book_edition_gap(p_pack public.book_packs)
returns table (missing bigint, extra bigint, different bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) filter (where e.id is null),
         count(*) filter (where d.key is null),
         count(*) filter (where e.id is not null and d.key is not null
           and (e.name <> d.name or e.data <> d.data))
    from (
      select * from private.book_edition_entries x
      where x.system_id = p_pack.system_id and x.book_key = p_pack.book_key
    ) d
    full join (
      select * from public.book_entries y
      where y.pack_id = coalesce(p_pack.content_pack_id, p_pack.id)
    ) e on e.kind = d.kind and e.key = d.key;
$$;

create function private.apply_book_edition(p_pack_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack public.book_packs%rowtype;
  v_edition private.book_editions%rowtype;
  v_gap record;
  v_token uuid := gen_random_uuid();
  v_target integer;
begin
  v_pack := private.lock_book_pack(p_pack_id);
  if not v_pack.is_ready or not private.has_new_book_edition(v_pack) then
    return null;
  end if;
  select * into v_edition from private.book_editions d
   where d.system_id = v_pack.system_id and d.book_key = v_pack.book_key;
  update public.book_packs set edition_checked_version = v_edition.version where id = p_pack_id;
  select * into v_gap from private.book_edition_gap(v_pack);
  -- Tem tudo da edição e mais alguma coisa, sem nunca ter seguido uma: o arquivo é mais novo.
  if v_pack.edition_version = 0 and v_gap.missing = 0 and v_gap.extra > 0 then
    return null;
  end if;
  if not private.proves_book_ownership(v_pack) then
    return null;
  end if;
  insert into private.book_update_entries (token, pack_id, kind, key, name, data, sort_order)
  select v_token, p_pack_id, d.kind, d.key, d.name, d.data, d.sort_order
    from private.book_edition_entries d
   where d.system_id = v_pack.system_id and d.book_key = v_pack.book_key;
  v_target := private.target_book_patch(v_pack);
  perform private.stage_book_patches(v_token, v_pack, 0, v_target);
  update public.book_packs set held_edition_version = null where id = p_pack_id;
  return private.apply_book_staging(
    v_token, v_pack, 'edition', greatest(v_pack.parser_version, v_edition.parser_version),
    v_target, v_edition.version);
end;
$$;

-- -----------------------------------------------------------------------------
-- Publicar
-- -----------------------------------------------------------------------------

-- O livro pronto vira a edição, se tiver tudo o que a atual tem e algo diferente. Devolve a versão
-- (null = nada publicado).
create function private.publish_edition_from_pack(p_pack_id uuid, p_note text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack public.book_packs%rowtype;
  v_gap record;
  v_version integer;
begin
  v_pack := private.lock_book_pack(p_pack_id);
  if not v_pack.is_ready then
    raise exception 'O livro ainda não terminou de importar.' using errcode = '22023';
  end if;
  select d.version into v_version from private.book_editions d
   where d.system_id = v_pack.system_id and d.book_key = v_pack.book_key;
  if v_version is not null then
    select * into v_gap from private.book_edition_gap(v_pack);
    if v_gap.missing > 0 then
      return null;
    end if;
    if v_gap.extra = 0 and v_gap.different = 0 then
      update public.book_packs set edition_version = v_version, edition_checked_version = v_version
       where id = p_pack_id;
      return null;
    end if;
  end if;
  v_version := coalesce(v_version, 0) + 1;
  delete from private.book_edition_entries d
   where d.system_id = v_pack.system_id and d.book_key = v_pack.book_key;
  insert into private.book_editions (system_id, book_key, version, note, parser_version, entry_total)
  select v_pack.system_id, v_pack.book_key, v_version, p_note, v_pack.parser_version, count(*)
    from public.book_entries e where e.pack_id = coalesce(v_pack.content_pack_id, v_pack.id)
  on conflict (system_id, book_key) do update
    set version = excluded.version, note = excluded.note,
        parser_version = excluded.parser_version, entry_total = excluded.entry_total,
        published_at = now();
  insert into private.book_edition_entries (system_id, book_key, kind, key, name, data, sort_order)
  select v_pack.system_id, v_pack.book_key, e.kind, e.key, e.name, e.data, e.sort_order
    from public.book_entries e where e.pack_id = coalesce(v_pack.content_pack_id, v_pack.id);
  update public.book_packs
     set edition_version = v_version, edition_checked_version = v_version, held_edition_version = null
   where id = p_pack_id;
  return v_version;
end;
$$;

-- Publica a partir do livro de uma conta e devolve os livros a atualizar (um por chamada: um erro
-- não para os outros).
create function public.publish_book_edition(p_pack_id uuid, p_note text)
returns setof uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.publish_edition_from_pack(p_pack_id, p_note);
  return query
    select p.id from public.book_packs p
      join public.book_packs source on source.id = p_pack_id
     where p.system_id = source.system_id and p.book_key = source.book_key and p.is_ready
       and private.has_new_book_edition(p)
     order by p.created_at;
end;
$$;

create function public.apply_book_edition_to(p_pack_id uuid)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.apply_book_edition(p_pack_id);
$$;

-- -----------------------------------------------------------------------------
-- Funções existentes, com a edição (o resto é igual a 20261216100000_book_updates.sql)
-- -----------------------------------------------------------------------------
drop function private.apply_book_staging(uuid, public.book_packs, text, integer, integer);
create function private.apply_book_staging(
  p_token uuid, p_pack public.book_packs, p_reason text, p_parser integer, p_patch integer,
  p_edition integer default null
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
  if p_reason in ('parser', 'edition') then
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
    update public.book_packs
       set parser_version = p_parser, patch_version = p_patch,
           edition_version = coalesce(p_edition, edition_version)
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
    ), '[]'::jsonb) || coalesce((
      select jsonb_agg(d.note) from private.book_editions d
       where p_edition is not null
         and d.system_id = p_pack.system_id and d.book_key = p_pack.book_key
    ), '[]'::jsonb),
    'items', coalesce(jsonb_agg(jsonb_build_object(
      'kind', l.kind, 'key', l.key, 'name', l.name, 'isNew', l.is_new, 'fields', l.fields
    ) order by l.position) filter (where l.position <= 40), '[]'::jsonb)
  ) into v_summary from listed l;

  select greatest(coalesce(max(r.version), 1), p_pack.data_version) + 1 into v_version
    from public.book_revisions r where r.pack_id = p_pack.id;
  insert into public.book_revisions (
    pack_id, version, from_version, reason, from_parser_version, to_parser_version,
    from_patch_version, to_patch_version, from_edition_version, to_edition_version, summary
  ) values (
    p_pack.id, v_version, p_pack.data_version, p_reason, p_pack.parser_version, p_parser,
    p_pack.patch_version, p_patch, p_pack.edition_version,
    coalesce(p_edition, p_pack.edition_version), v_summary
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
     set parser_version = p_parser, patch_version = p_patch, data_version = v_version,
         edition_version = coalesce(p_edition, edition_version)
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

create or replace function public.commit_book_update(p_token uuid)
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
  -- O livro segue uma edição publicada: o arquivo antigo da pessoa não desfaz o que veio dela.
  if v_pack.edition_version > 0 then
    update private.book_update_entries s set name = e.name, data = e.data
      from private.book_edition_entries d, public.book_entries e
     where s.token = p_token
       and d.system_id = v_pack.system_id and d.book_key = v_pack.book_key
       and d.kind = s.kind and d.key = s.key
       and e.pack_id = coalesce(v_pack.content_pack_id, v_pack.id)
       and e.kind = s.kind and e.key = s.key;
  end if;
  -- O arquivo original não tem a errata: ela é reaplicada por cima do resultado novo.
  perform private.stage_book_patches(p_token, v_pack, 0, v_target);
  update public.book_packs
     set held_parser_version = null,
         held_patch_version = case when v_target > v_pack.patch_version then null else held_patch_version end
   where id = v_pack.id;
  return private.apply_book_staging(p_token, v_pack, 'parser', v_job.parser_version, v_target);
end;
$$;

create or replace function public.finish_book_import(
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
  -- O responsável pelo Codexveil enviou um arquivo mais completo: ele vira a edição do livro.
  if private.is_creator(v_pack.owner_id) then
    perform private.publish_edition_from_pack(p_pack_id, 'Livro atualizado com o arquivo mais novo.');
  end if;
end;
$$;

create or replace function public.apply_my_book_patches()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack public.book_packs%rowtype;
  v_total integer := 0;
  v_editions integer := 0;
  v_changed boolean;
begin
  for v_pack in
    select * from public.book_packs p
    where p.owner_id = (select auth.uid()) and p.is_ready order by p.system_id, p.book_key
  loop
    v_changed := private.target_book_patch(v_pack) > v_pack.patch_version
      and private.apply_book_patches(v_pack.id) is not null;
    -- Trocar um livro inteiro é pesado: até três por visita, o resto na próxima.
    if v_editions < 3 and private.has_new_book_edition(v_pack) then
      v_editions := v_editions + 1;
      v_changed := private.apply_book_edition(v_pack.id) is not null or v_changed;
    end if;
    if v_changed then
      v_total := v_total + 1;
    end if;
  end loop;
  return v_total;
end;
$$;

create or replace function public.rollback_book_update(p_pack_id uuid)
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
           then greatest(v_revision.to_patch_version, held_patch_version) else held_patch_version end,
         edition_version = v_revision.from_edition_version,
         held_edition_version = case
           when v_revision.to_edition_version > v_revision.from_edition_version
           then greatest(v_revision.to_edition_version, held_edition_version)
           else held_edition_version end
   where id = p_pack_id;
  perform private.settle_book_content(p_pack_id);
  return v_revision.from_version;
end;
$$;

create or replace function public.resume_book_updates(p_pack_id uuid)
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
  update public.book_packs set held_parser_version = null, held_patch_version = null,
         held_edition_version = null, edition_checked_version = edition_version
   where id = p_pack_id;
  perform private.apply_book_patches(p_pack_id);
  perform private.apply_book_edition(p_pack_id);
end;
$$;

revoke all on function private.book_entry_prose(jsonb) from public;
revoke all on function private.proves_book_ownership(public.book_packs) from public;
revoke all on function private.has_new_book_edition(public.book_packs) from public;
revoke all on function private.book_edition_gap(public.book_packs) from public;
revoke all on function private.apply_book_edition(uuid) from public;
revoke all on function private.publish_edition_from_pack(uuid, text) from public;
revoke all on function private.apply_book_staging(uuid, public.book_packs, text, integer, integer, integer) from public;
revoke all on function public.publish_book_edition(uuid, text) from public, anon, authenticated;
revoke all on function public.apply_book_edition_to(uuid) from public, anon, authenticated;
grant execute on function public.publish_book_edition(uuid, text) to service_role;
grant execute on function public.apply_book_edition_to(uuid) to service_role;
