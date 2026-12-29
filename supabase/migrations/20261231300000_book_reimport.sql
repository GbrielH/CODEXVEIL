-- Uma tentativa por exemplar. Os lotes só entram no livro na transação final.
create table private.book_import_jobs (
  token uuid primary key default gen_random_uuid(),
  pack_id uuid not null unique references public.book_packs (id) on delete cascade,
  book jsonb not null,
  expected integer not null check (expected between 1 and 6000),
  has_source boolean not null,
  created_pack boolean not null,
  started_at timestamptz not null default now()
);

create table private.book_import_entries (
  token uuid not null references private.book_import_jobs (token) on delete cascade,
  kind text not null check (char_length(kind) between 1 and 80),
  key text not null check (char_length(key) between 1 and 80),
  name text not null check (char_length(name) between 1 and 200),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  sort_order integer not null check (sort_order between 0 and 5999),
  size_bytes integer not null check (size_bytes > 0),
  primary key (token, kind, key),
  unique (token, sort_order)
);

alter table private.book_import_jobs enable row level security;
alter table private.book_import_entries enable row level security;

revoke all on table private.book_import_jobs from public, anon, authenticated;
revoke all on table private.book_import_entries from public, anon, authenticated;

-- Mantém os caminhos antigos e aceita o arquivo exclusivo de uma tentativa do dono.
create or replace function private.can_upload_book_source(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_own_book_source_path(p_name) and exists (
    select 1
      from public.book_packs p
      left join private.book_import_jobs j on j.pack_id = p.id
     where p.owner_id = (select auth.uid())
       and (
         p_name = p.owner_id::text || '/' || p.id::text || '.json'
         or (
           j.has_source
           and p_name = p.owner_id::text || '/' || j.token::text || '.json'
         )
       )
  );
$$;

revoke all on function private.can_upload_book_source(text) from public, anon;
grant execute on function private.can_upload_book_source(text) to authenticated, service_role;

-- Nem uma resposta perdida pode levar o cliente a apagar o arquivo em uso.
drop policy "Livros: o dono apaga o arquivo" on storage.objects;

create policy "Livros: o dono apaga o arquivo sem vínculo"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'book-sources'
    and private.is_own_book_source_path(name)
    and not exists (
      select 1 from public.book_sources s where s.path = storage.objects.name
    )
  );

create function public.begin_book_import(
  p_owner_id uuid, p_system_id text, p_book jsonb, p_total integer, p_has_source boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack public.book_packs%rowtype;
  v_job private.book_import_jobs%rowtype;
  v_created boolean := false;
  v_token uuid;
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner_id then
    raise exception 'Conta inválida.' using errcode = '42501';
  end if;
  if p_total > 6000 then
    perform private.raise_limit_reached('maxBookEntries');
  end if;
  if p_total is null or p_total < 1 or p_has_source is null
     or jsonb_typeof(p_book) is distinct from 'object'
     or pg_column_size(p_book) > 8192 then
    raise exception 'O arquivo não trouxe um livro válido.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('codexveil:book_packs:' || p_owner_id::text, 0)
  );
  select * into v_pack from public.book_packs p
   where p.owner_id = p_owner_id
     and p.system_id = p_system_id
     and p.book_key = p_book ->> 'id'
   for update;

  if v_pack.id is null then
    -- Só a primeira importação ocupa uma vaga e precisa reservar o acesso às imagens.
    insert into public.book_packs (
      owner_id, system_id, book_key, name, category, edition, origin
    ) values (
      p_owner_id, p_system_id, p_book ->> 'id', p_book ->> 'name',
      p_book ->> 'category', p_book ->> 'edition', p_book ->> 'origin'
    ) returning * into v_pack;
    v_created := true;
  else
    select * into v_job from private.book_import_jobs j
     where j.pack_id = v_pack.id for update;
    if v_job.token is not null then
      if v_job.started_at > now() - interval '30 minutes' then
        raise exception 'Este livro já está sendo importado. Aguarde a outra importação.'
          using errcode = '22023';
      end if;
      -- Tentativa abandonada. O arquivo sem vínculo fica para cleanup-orphans.
      v_created := v_job.created_pack and not v_pack.is_ready;
      delete from private.book_import_jobs where token = v_job.token;
    end if;
  end if;

  insert into private.book_import_jobs (pack_id, book, expected, has_source, created_pack)
  values (v_pack.id, p_book, p_total, p_has_source, v_created)
  returning token into v_token;
  return v_token;
end;
$$;

create function public.stage_book_import(p_token uuid, p_entries jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job private.book_import_jobs%rowtype;
  v_count integer;
  v_bytes bigint;
begin
  select j.* into v_job from private.book_import_jobs j
   where j.token = p_token and private.owns_book_pack(j.pack_id)
   for update;
  if v_job.token is null then
    raise exception 'Importação não encontrada.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_entries) is distinct from 'array'
     or jsonb_array_length(p_entries) not between 1 and 400 then
    raise exception 'Lote de entradas inválido.' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(p_entries)
      as e(data jsonb, sort_order integer)
    where e.sort_order < 0 or e.sort_order >= v_job.expected
       or pg_column_size(e.data) > 131072
  ) then
    raise exception 'Entrada inválida ou grande demais.' using errcode = '22023';
  end if;

  insert into private.book_import_entries (
    token, kind, key, name, data, sort_order, size_bytes
  )
  select p_token, e.kind, e.key, e.name, e.data, e.sort_order,
         pg_column_size(e.data) + octet_length(e.name)
    from jsonb_to_recordset(p_entries)
      as e(kind text, key text, name text, data jsonb, sort_order integer);

  select count(*), coalesce(sum(e.size_bytes), 0) into v_count, v_bytes
    from private.book_import_entries e where e.token = p_token;
  if v_count > v_job.expected then
    perform private.raise_limit_reached('maxBookEntries');
  end if;
  if v_bytes > 25 * 1024 * 1024 then
    perform private.raise_limit_reached('maxBookBytes');
  end if;
end;
$$;

-- Só devolve um caminho se o cancelamento venceu a disputa com a confirmação.
create function public.cancel_book_import(p_token uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack public.book_packs%rowtype;
  v_job private.book_import_jobs%rowtype;
begin
  select p.* into v_pack
    from public.book_packs p
    join private.book_import_jobs j on j.pack_id = p.id
   where j.token = p_token and p.owner_id = (select auth.uid())
   for update of p;
  if v_pack.id is null then
    return null;
  end if;
  delete from private.book_import_jobs j
   where j.token = p_token and j.pack_id = v_pack.id
   returning * into v_job;
  if v_job.token is null then
    return null;
  end if;
  if v_job.created_pack and not v_pack.is_ready then
    delete from public.book_packs where id = v_pack.id and not is_ready;
  end if;
  if v_job.has_source then
    return v_pack.owner_id::text || '/' || p_token::text || '.json';
  end if;
  return null;
end;
$$;

create function public.commit_book_import(
  p_token uuid, p_parser_version integer, p_source jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job private.book_import_jobs%rowtype;
  v_pack public.book_packs%rowtype;
  v_owner uuid := auth.uid();
  v_id uuid;
  v_count integer;
  v_bytes bigint;
  v_counts jsonb;
  v_old_path text;
  v_new_path text;
  v_version integer;
  v_update uuid;
  v_result jsonb;
begin
  select j.pack_id into v_id from private.book_import_jobs j
   where j.token = p_token and private.owns_book_pack(j.pack_id);
  if v_id is null then
    raise exception 'Importação não encontrada.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('codexveil:book_packs:' || v_owner::text, 0));
  v_pack := private.lock_book_pack(v_id);
  select * into v_job from private.book_import_jobs j
   where j.token = p_token and j.pack_id = v_id for update;
  if v_job.token is null or v_pack.owner_id is distinct from v_owner
     or v_pack.book_key is distinct from (v_job.book ->> 'id') then
    raise exception 'Importação não encontrada.' using errcode = '42501';
  end if;

  select count(*), coalesce(sum(e.size_bytes), 0) into v_count, v_bytes
    from private.book_import_entries e where e.token = p_token;
  if v_count <> v_job.expected then
    raise exception 'Ainda faltam entradas do livro.' using errcode = '22023';
  end if;
  if v_bytes > 25 * 1024 * 1024 then
    perform private.raise_limit_reached('maxBookBytes');
  end if;
  if v_bytes + (
    select coalesce(sum(p.content_bytes), 0) from public.book_packs p
     where p.owner_id = v_owner and p.id <> v_id
  ) > 60 * 1024 * 1024 then
    perform private.raise_limit_reached('maxBookStorage');
  end if;
  select jsonb_object_agg(c.kind, c.total) into v_counts
    from (
      select e.kind, count(*) as total from private.book_import_entries e
       where e.token = p_token group by e.kind
    ) c;

  if v_job.has_source then
    v_new_path := v_owner::text || '/' || p_token::text || '.json';
    if jsonb_typeof(p_source) is distinct from 'object'
       or (p_source ->> 'byte_size')::bigint not between 1 and 31457280
       or not exists (
         select 1 from storage.objects o
          where o.bucket_id = 'book-sources' and o.name = v_new_path
            and o.owner_id = v_owner::text
       ) then
      raise exception 'O envio do arquivo não terminou.' using errcode = '22023';
    end if;
  elsif p_source is not null and p_source <> 'null'::jsonb then
    raise exception 'Arquivo inesperado.' using errcode = '22023';
  end if;

  -- Um leitor que começou antes da troca não pode confirmar o conteúdo antigo depois.
  delete from private.book_update_jobs j where j.pack_id = v_id returning token into v_update;
  if v_update is not null then
    delete from private.book_update_entries where token = v_update;
  end if;

  -- As revisões anteriores continuam no histórico, sem desfazer a nova importação.
  select greatest(v_pack.data_version, coalesce(max(r.version), 1))
    into v_version from public.book_revisions r where r.pack_id = v_id;
  if v_pack.is_ready then
    v_version := v_version + 1;
  end if;
  update public.book_revisions
     set undoable = false, seen_at = coalesce(seen_at, now())
   where pack_id = v_id and (undoable or seen_at is null);
  delete from private.book_revision_undo u using public.book_revisions r
   where r.pack_id = v_id and u.revision_id = r.id;

  -- Se outro exemplar usa estas entradas, ele conserva a cópia anterior.
  perform private.detach_book_content(v_id);
  perform set_config('codexveil.book_copy', '1', true);
  delete from public.book_entries where pack_id = v_id;
  insert into public.book_entries (pack_id, kind, key, name, data, sort_order)
  select v_id, e.kind, e.key, e.name, e.data, e.sort_order
    from private.book_import_entries e where e.token = p_token;
  perform set_config('codexveil.book_copy', '', true);

  update public.book_packs
     set name = v_job.book ->> 'name',
         category = v_job.book ->> 'category',
         edition = v_job.book ->> 'edition',
         origin = v_job.book ->> 'origin',
         entry_total = v_count, content_bytes = v_bytes,
         content_pack_id = null, content_hash = null, is_ready = false,
         parser_version = p_parser_version, data_version = v_version,
         patch_version = 0, edition_version = 0, edition_checked_version = 0,
         held_parser_version = null, held_patch_version = null, held_edition_version = null
   where id = v_id;

  delete from public.book_sources where pack_id = v_id returning path into v_old_path;
  if v_job.has_source then
    insert into public.book_sources (
      pack_id, path, file_name, byte_size, sha256, reconstructed
    ) values (
      v_id, v_new_path, p_source ->> 'file_name', (p_source ->> 'byte_size')::bigint,
      p_source ->> 'sha256', coalesce((p_source ->> 'reconstructed')::boolean, false)
    );
  end if;

  -- Reutiliza erratas, deduplicação, publicação pelo criador e prova de posse.
  perform public.finish_book_import(v_id, v_counts, p_parser_version);
  perform private.apply_book_edition(v_id);

  delete from private.book_import_jobs where token = p_token;

  -- Devolve o resumo na mesma transação, sem uma leitura obrigatória depois da troca.
  select jsonb_build_object(
    'oldPath', v_old_path,
    'pack', jsonb_build_object(
      'id', p.id, 'owner_id', p.owner_id, 'system_id', p.system_id, 'book_key', p.book_key,
      'name', p.name, 'category', p.category, 'edition', p.edition, 'origin', p.origin,
      'is_ready', p.is_ready, 'updated_at', p.updated_at,
      'parser_version', p.parser_version, 'data_version', p.data_version,
      'held_parser_version', p.held_parser_version,
      'held_patch_version', p.held_patch_version,
      'held_edition_version', p.held_edition_version,
      'book_entry_counts', coalesce((
        select jsonb_agg(jsonb_build_object('kind', c.kind, 'total', c.total))
          from public.book_entry_counts c where c.pack_id = p.id
      ), '[]'::jsonb)
    )
  ) into v_result from public.book_packs p where p.id = v_id and p.is_ready;
  if v_result is null then
    raise exception 'O livro não ficou pronto.' using errcode = '22023';
  end if;
  return v_result;
end;
$$;

-- A exclusão explícita também precisa conhecer o caminho da versão atual.
create function public.remove_book_pack(p_pack_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_path text;
begin
  if not private.owns_book_pack(p_pack_id) then
    raise exception 'Livro não encontrado.' using errcode = '42501';
  end if;
  perform private.lock_book_pack(p_pack_id);
  select s.path into v_path from public.book_sources s where s.pack_id = p_pack_id;
  delete from public.book_packs where id = p_pack_id and owner_id = (select auth.uid());
  return v_path;
end;
$$;

-- Uma edição por chamada. A visita seguinte tenta de novo os livros que falharam.
create function public.apply_my_book_patches_report(p_skip jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack public.book_packs%rowtype;
  v_total integer := 0;
  v_failed uuid[] := array[]::uuid[];
  v_edition_applied boolean := false;
  v_changed boolean;
begin
  if jsonb_typeof(p_skip) is distinct from 'array' then
    raise exception 'Lista de livros inválida.' using errcode = '22023';
  end if;
  for v_pack in
    select * from public.book_packs p
     where p.owner_id = (select auth.uid()) and p.is_ready
       and not (p_skip ? p.id::text)
     order by p.system_id, p.book_key
  loop
    begin
      v_changed := private.target_book_patch(v_pack) > v_pack.patch_version
        and private.apply_book_patches(v_pack.id) is not null;
      if not v_edition_applied and private.has_new_book_edition(v_pack) then
        if private.apply_book_edition(v_pack.id) is not null then
          v_edition_applied := true;
          v_changed := true;
        end if;
      end if;
      if v_changed then
        v_total := v_total + 1;
      end if;
    exception when others then
      v_failed := array_append(v_failed, v_pack.id);
      raise warning 'Falha ao atualizar o livro % (SQLSTATE %).', v_pack.id, sqlstate;
    end;
  end loop;
  return jsonb_build_object(
    'changed', v_total, 'failed', cardinality(v_failed), 'failedIds', v_failed
  );
end;
$$;

-- O app já instalado continua recebendo apenas a quantidade de alterações.
create or replace function public.apply_my_book_patches()
returns integer
language sql
security definer
set search_path = ''
as $$
  select (public.apply_my_book_patches_report('[]'::jsonb) ->> 'changed')::integer;
$$;

revoke all on function public.begin_book_import(uuid, text, jsonb, integer, boolean)
  from public, anon;
revoke all on function public.stage_book_import(uuid, jsonb) from public, anon;
revoke all on function public.cancel_book_import(uuid) from public, anon;
revoke all on function public.commit_book_import(uuid, integer, jsonb) from public, anon;
revoke all on function public.remove_book_pack(uuid) from public, anon;
revoke all on function public.apply_my_book_patches_report(jsonb) from public, anon;
revoke all on function public.apply_my_book_patches() from public, anon;

grant execute on function public.begin_book_import(uuid, text, jsonb, integer, boolean)
  to authenticated;
grant execute on function public.stage_book_import(uuid, jsonb) to authenticated;
grant execute on function public.cancel_book_import(uuid) to authenticated;
grant execute on function public.commit_book_import(uuid, integer, jsonb) to authenticated;
grant execute on function public.remove_book_pack(uuid) to authenticated;
grant execute on function public.apply_my_book_patches_report(jsonb) to authenticated;
grant execute on function public.apply_my_book_patches() to authenticated;
