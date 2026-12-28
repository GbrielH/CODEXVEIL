-- A prova de posse precisa incluir a parte do mestre, quando ela existe.
-- A categoria usada na prova vem da publicação, nunca de quem pede a edição.

alter table private.book_editions add column category text;

update private.book_editions d
   set category = coalesce((
     select p.category
       from public.book_packs p
      where p.system_id = d.system_id and p.book_key = d.book_key
        and p.is_ready and private.is_creator(p.owner_id)
      order by (p.edition_version = d.version) desc, p.updated_at desc, p.id
      limit 1
   -- Sem exemplar do criador, vale a regra mais rígida: as seções contam como parte do mestre.
   ), 'gm');

alter table private.book_editions alter column category set not null;

-- Mesmos tipos liberados ao jogador em private.can_read_book_entry.
-- Tipos novos ficam com o mestre até serem liberados explicitamente.
create function private.is_player_book_kind(p_kind text, p_category text)
returns boolean
language sql
immutable
security definer
set search_path = ''
as $$
  select coalesce(
    p_kind in (
      'class', 'subclass', 'species', 'background', 'feat', 'spell', 'spell_list',
      'deity', 'equipment', 'class_option', 'characteristic', 'assimilation', 'artifact',
      'arc_anomaly', 'arc_reality', 'arc_competency', 'anomalous_ability', 'requisition',
      'tool',
      'cp_role', 'cp_gear', 'cp_cyberware', 'cp_program', 'cp_injury', 'cp_lifepath',
      'cp_table'
    )
    or (p_kind = 'section' and p_category in ('core', 'player', 'setting')),
    false
  );
$$;

create or replace function private.proves_book_ownership(p_pack public.book_packs)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with labeled as materialized (
    select d.kind, d.key, d.name, d.data, private.book_entry_prose(d.data) as prose,
           not private.is_player_book_kind(d.kind, b.category) as gm
      from private.book_edition_entries d
      join private.book_editions b
        on b.system_id = d.system_id and b.book_key = d.book_key
     where d.system_id = p_pack.system_id and d.book_key = p_pack.book_key
  ), edition as materialized (
    -- Texto do mestre que se repete numa entrada de jogador não prova nada: a mesa já o lê.
    select l.kind, l.key, l.name, l.data, l.gm,
           l.gm
             and not exists (select 1 from labeled p where not p.gm and p.data = l.data)
             and not exists (select 1 from labeled p where not p.gm and p.prose = l.prose)
             as gm_only
      from labeled l
  ), matched as materialized (
    select d.key is not null as hit, d.gm_only,
           coalesce(d.name = e.name and (
             d.data = e.data or private.book_entry_prose(d.data) = private.book_entry_prose(e.data)
           ), false) as same
      from public.book_entries e
      left join edition d on d.kind = e.kind and d.key = e.key
     where e.pack_id = coalesce(p_pack.content_pack_id, p_pack.id)
  ), proof as (
    select count(*) as total,
           count(*) filter (where m.hit) as hits,
           count(*) filter (where m.same) as same,
           count(*) filter (where m.same and m.gm_only) as same_gm
      from matched m
  ), required as (
    select count(*) as total, count(*) filter (where d.gm) as gm,
           count(*) filter (where d.gm_only) as gm_only
      from edition d
  )
  select p.total > 0 and r.total > 0
    and p.hits >= p.total * 0.8
    and p.same >= p.total * 0.5
    and case when r.gm > 0 then
      p.same_gm > 0 and p.same_gm >= r.gm_only * 0.5 and p.same >= r.total * 0.1
    else
      p.same >= r.total * 0.2
    end
  from proof p cross join required r;
$$;

create or replace function private.apply_book_edition(p_pack_id uuid)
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
  -- Uma entrada a mais também pode vir de uma cópia antiga com textos desatualizados.
  if v_pack.edition_version = 0 and v_gap.missing = 0 and v_gap.extra > 0
     and (v_gap.different = 0 or v_pack.parser_version > v_edition.parser_version) then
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

create or replace function private.publish_edition_from_pack(p_pack_id uuid, p_note text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pack public.book_packs%rowtype;
  v_gap record;
  v_version integer;
  v_parser integer;
  v_pack_length bigint;
  v_edition_length bigint;
begin
  v_pack := private.lock_book_pack(p_pack_id);
  if not v_pack.is_ready then
    raise exception 'O livro ainda não terminou de importar.' using errcode = '22023';
  end if;
  select d.version, d.parser_version into v_version, v_parser from private.book_editions d
   where d.system_id = v_pack.system_id and d.book_key = v_pack.book_key;
  if v_version is not null then
    if v_pack.parser_version < v_parser then
      return null;
    end if;
    select * into v_gap from private.book_edition_gap(v_pack);
    if v_gap.missing > 0 then
      return null;
    end if;
    if v_gap.extra = 0 and v_gap.different = 0 then
      update public.book_packs set edition_version = v_version, edition_checked_version = v_version
       where id = p_pack_id;
      return null;
    end if;
    -- As chaves podem estar todas presentes em um arquivo que perdeu texto.
    select coalesce(sum(length(e.data::text)), 0) into v_pack_length
      from public.book_entries e
     where e.pack_id = coalesce(v_pack.content_pack_id, v_pack.id);
    select coalesce(sum(length(d.data::text)), 0) into v_edition_length
      from private.book_edition_entries d
     where d.system_id = v_pack.system_id and d.book_key = v_pack.book_key;
    if v_pack_length < v_edition_length * 0.98 then
      return null;
    end if;
  end if;
  v_version := coalesce(v_version, 0) + 1;
  delete from private.book_edition_entries d
   where d.system_id = v_pack.system_id and d.book_key = v_pack.book_key;
  insert into private.book_editions (
    system_id, book_key, version, note, parser_version, entry_total, category
  )
  select v_pack.system_id, v_pack.book_key, v_version, p_note, v_pack.parser_version,
         count(*), v_pack.category
    from public.book_entries e where e.pack_id = coalesce(v_pack.content_pack_id, v_pack.id)
  on conflict (system_id, book_key) do update
    set version = excluded.version, note = excluded.note,
        parser_version = excluded.parser_version, entry_total = excluded.entry_total,
        category = excluded.category, published_at = now();
  insert into private.book_edition_entries (system_id, book_key, kind, key, name, data, sort_order)
  select v_pack.system_id, v_pack.book_key, e.kind, e.key, e.name, e.data, e.sort_order
    from public.book_entries e where e.pack_id = coalesce(v_pack.content_pack_id, v_pack.id);
  update public.book_packs
     set edition_version = v_version, edition_checked_version = v_version, held_edition_version = null
   where id = p_pack_id;
  return v_version;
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
  v_edition_applied boolean := false;
  v_changed boolean;
begin
  for v_pack in
    select * from public.book_packs p
    where p.owner_id = (select auth.uid()) and p.is_ready order by p.system_id, p.book_key
  loop
    begin
      v_changed := private.target_book_patch(v_pack) > v_pack.patch_version
        and private.apply_book_patches(v_pack.id) is not null;
      -- Uma edição por chamada. Recusas e erros deixam a vez para o próximo livro.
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
      raise warning 'Falha ao atualizar o livro % (SQLSTATE %).', v_pack.id, sqlstate;
    end;
  end loop;
  return v_total;
end;
$$;

revoke all on function private.is_player_book_kind(text, text) from public;
revoke all on function private.proves_book_ownership(public.book_packs) from public;
revoke all on function private.apply_book_edition(uuid) from public;
revoke all on function private.publish_edition_from_pack(uuid, text) from public;
revoke all on function public.apply_my_book_patches() from public, anon;
grant execute on function public.apply_my_book_patches() to authenticated;

-- Reavaliar recusas da regra antiga sem desfazer a escolha de quem voltou uma edição.
update public.book_packs
   set edition_checked_version = edition_version
 where edition_checked_version > greatest(edition_version, coalesce(held_edition_version, 0));
