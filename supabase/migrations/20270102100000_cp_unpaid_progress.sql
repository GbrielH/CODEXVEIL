-- Cyberpunk RED: pendências, desfazer e histórico dos gastos de PM.
-- O guarda de 20270101100000 continua conferindo o preço e o vínculo.

alter table private.cp_ip_history
  alter column campaign_id drop not null,
  drop constraint cp_ip_history_amount_check,
  add constraint cp_ip_history_amount_check
    check (amount between -1000000 and 1000000 and amount <> 0);

-- Uma perícia já presente no nível zero deve continuar na ficha ao desfazer.
alter table private.cp_unpaid_progress
  add column kept_zero text[] not null default '{}'::text[];

-- Antes desta migração, o limite zero não distinguia uma perícia nova de uma antiga.
-- Na dúvida, conservar a entrada evita apagar uma especialidade já cadastrada.
update private.cp_unpaid_progress u
set kept_zero = array(
  select e.key
  from jsonb_each_text(u.limits) e
  where e.key ~ '^s[0-9]+$' and e.value = '0'
  order by e.key
);

create function private.cp_record_ip()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_old integer;
  v_next integer;
  v_limits jsonb;
  v_zero text[];
  v_marks jsonb;
  v_slots text[];
  v_roles boolean;
  v_list text;
  v_field text;
  v_slot text;
  v_item jsonb;
  v_code text;
  v_label text;
  v_level integer;
  v_reason text;
  i integer;
begin
  if new.system_id <> 'cyberpunk-red' then return new; end if;

  v_old := private.cp_int(old.sheet -> 'improvementPoints', 0);
  v_next := private.cp_int(new.sheet -> 'improvementPoints', 0);

  if new.sheet -> 'skills' is not distinct from old.sheet -> 'skills'
    and new.sheet -> 'roles' is not distinct from old.sheet -> 'roles'
    and v_next >= v_old
  then return new; end if;

  v_before := private.cp_ip_progress(old.sheet);
  v_after := private.cp_ip_progress(new.sheet);

  if old.campaign_id is null and new.campaign_id is null then
    select u.limits, u.kept_zero into v_limits, v_zero
    from private.cp_unpaid_progress u where u.character_id = new.id;

    if found and v_before is not null and v_after is not null then
      -- A mesma correspondência de posições, nomes e especialidades usada pelo guarda.
      -- O marcador -1 só existe durante este cálculo.
      select coalesce(jsonb_object_agg('s' || e.pos::text, -1), '{}'::jsonb)
      into v_marks
      from jsonb_array_elements(v_before -> 'skills') with ordinality as e(item, pos)
      where (e.item ->> 'level')::integer = 0
        or ('s' || e.pos::text) = any(v_zero);

      v_marks := private.cp_ip_unpaid(v_before, v_after, v_marks, false);

      select coalesce(array_agg(k order by k), '{}'::text[]) into v_slots
      from jsonb_object_keys(v_limits) k
      where v_limits ->> k = '0' and v_marks ->> k = '-1';

      if v_slots is distinct from v_zero then
        update private.cp_unpaid_progress
        set kept_zero = v_slots where character_id = new.id;
      end if;
    end if;
  end if;

  if v_next >= v_old then return new; end if;

  -- Só registra um avanço que passou pela validação de preço.
  if v_before is null or v_after is null
    or private.cp_ip_step(v_before, v_after) <> v_old - v_next
  then
    raise exception 'Confira o custo do aumento em PM.'
      using errcode = '42501', hint = 'CVIP';
  end if;

  v_roles := v_before -> 'roles' <> v_after -> 'roles';
  v_list := case when v_roles then 'roles' else 'skills' end;
  v_field := case when v_roles then 'rank' else 'level' end;

  for i in 0..jsonb_array_length(v_after -> v_list) - 1 loop
    v_item := v_after -> v_list -> i;
    if v_item is not distinct from v_before -> v_list -> i then continue; end if;

    v_slot := (case when v_roles then 'r' else 's' end) || (i + 1)::text;

    if coalesce(v_limits ? v_slot, false) then
      raise exception 'Desfaça o aumento sem PM deste item antes de gastar pontos nele.'
        using errcode = '42501', hint = 'CVIP';
    end if;

    if v_roles and i = jsonb_array_length(v_before -> 'roles')
      and coalesce(v_limits ? ('r' || i::text), false)
      and (v_limits ->> ('r' || i::text))::integer < 4
    then
      raise exception 'Desfaça o aumento sem PM do último papel antes de abrir outro.'
        using errcode = '42501', hint = 'CVIP';
    end if;

    v_code := v_item ->> (case when v_roles then 'role' else 'skill' end);
    v_label := regexp_replace(coalesce(v_item ->> 'specialty', ''), '[[:cntrl:]]', ' ', 'g');
    v_level := (v_item ->> v_field)::integer;
    v_reason := format(
      '%s %s%s · %s → %s',
      case when v_roles then 'Papel' else 'Perícia' end,
      v_code,
      case when btrim(v_label) <> '' then ' (' || btrim(v_label) || ')' else '' end,
      v_level - 1,
      v_level
    );

    insert into private.cp_ip_history (
      campaign_id, character_id, author_id, amount, balance, reason, previous_version
    ) values (
      old.campaign_id, old.id, auth.uid(), v_next - v_old, v_next, v_reason, old.version
    );
    return new;
  end loop;

  raise exception 'Não foi possível identificar o gasto de PM.'
    using errcode = '42501', hint = 'CVIP';
end;
$$;

revoke all on function private.cp_record_ip() from public, anon, authenticated;

create trigger characters_cp_record_ip
  after update of sheet on public.characters
  for each row execute function private.cp_record_ip();

-- Não devolve a ficha, os segredos nem os dados dos outros personagens.
create function public.cp_ip_state(p_character_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_row public.characters;
  v_owner boolean;
  v_limits jsonb;
  v_zero text[];
  v_progress jsonb;
  v_pending jsonb := '[]'::jsonb;
  v_entry record;
  v_role boolean;
  v_item jsonb;
begin
  select c.* into v_row from public.characters c
  where c.id = p_character_id and c.system_id = 'cyberpunk-red';

  if not found or auth.uid() is null then return null; end if;
  v_owner := v_row.owner_id = auth.uid();
  if not v_owner and not private.can_edit_character_sheet(v_row.id) then
    return null;
  end if;

  select u.limits, u.kept_zero into v_limits, v_zero
  from private.cp_unpaid_progress u where u.character_id = v_row.id;

  if found then
    v_progress := private.cp_ip_progress(v_row.sheet);
    for v_entry in
      select key, value from jsonb_each_text(v_limits)
      order by left(key, 1), substr(key, 2)::integer
    loop
      v_role := left(v_entry.key, 1) = 'r';
      v_item := v_progress -> (case when v_role then 'roles' else 'skills' end)
        -> (substr(v_entry.key, 2)::integer - 1);

      if v_item is null then
        raise exception 'Não foi possível identificar uma pendência da ficha.'
          using errcode = '22023';
      end if;

      v_pending := v_pending || jsonb_build_array(jsonb_build_object(
        'slot', v_entry.key,
        'kind', case when v_role then 'role' else 'skill' end,
        'code', v_item ->> (case when v_role then 'role' else 'skill' end),
        'specialty', coalesce(v_item ->> 'specialty', ''),
        'before', v_entry.value::integer,
        'after', (v_item ->> (case when v_role then 'rank' else 'level' end))::integer,
        'remove', v_entry.value::integer = 0 and not (v_entry.key = any(v_zero))
      ));
    end loop;
  end if;

  return jsonb_build_object(
    'characterId', v_row.id,
    'version', v_row.version,
    'loose', v_row.campaign_id is null and v_row.npc_campaign_id is null,
    'canUndo', v_row.campaign_id is null and private.can_edit_character_sheet(v_row.id),
    'awardCampaignId', case when private.can_manage_campaign(v_row.campaign_id)
      and exists (select 1 from private.cp_roster p where p.id = v_row.id)
      then v_row.campaign_id else null end,
    'pending', v_pending,
    'history', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', h.id, 'name', v_row.name, 'amount', h.amount, 'balance', h.balance,
        'reason', h.reason, 'at', h.created_at
      ) order by h.created_at desc, h.previous_version desc)
      from private.cp_ip_history h
      where h.character_id = v_row.id
        and (v_owner or h.campaign_id = v_row.campaign_id)
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.cp_ip_state(uuid) from public, anon;
grant execute on function public.cp_ip_state(uuid) to authenticated, service_role;

-- p_slot é uma posição fornecida pela leitura da mesma versão. '*' desfaz todas.
create function public.cp_undo_ip(p_character_id uuid, p_version integer, p_slot text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.characters;
  v_limits jsonb;
  v_zero text[];
  v_remaining jsonb := '{}'::jsonb;
  v_kept text[] := '{}'::text[];
  v_sheet jsonb;
  v_result jsonb;
  v_entry jsonb;
  v_list text;
  v_prefix text;
  v_field text;
  v_slot text;
  v_new_slot text;
  v_limit integer;
  v_version integer;
  i integer;
begin
  select c.* into v_row from public.characters c
  where c.id = p_character_id and c.system_id = 'cyberpunk-red'
    and c.campaign_id is null
    and private.can_edit_character_sheet(c.id)
  for update;

  if not found or auth.uid() is null then
    raise exception 'Você não pode desfazer aumentos desta ficha.' using errcode = '42501';
  end if;
  if v_row.version is distinct from p_version then
    raise exception 'A ficha mudou. Confira os aumentos de novo.' using errcode = '40001';
  end if;

  select u.limits, u.kept_zero into v_limits, v_zero
  from private.cp_unpaid_progress u where u.character_id = v_row.id for update;

  if not found or p_slot is null or (p_slot <> '*' and not v_limits ? p_slot) then
    raise exception 'Esse aumento não está mais pendente.' using errcode = '22023';
  end if;

  v_sheet := v_row.sheet;
  foreach v_list in array array['skills', 'roles'] loop
    if not v_sheet ? v_list then continue; end if;
    v_prefix := case when v_list = 'roles' then 'r' else 's' end;
    v_field := case when v_list = 'roles' then 'rank' else 'level' end;
    v_result := '[]'::jsonb;

    for i in 0..jsonb_array_length(v_sheet -> v_list) - 1 loop
      v_slot := v_prefix || (i + 1)::text;
      v_entry := v_sheet -> v_list -> i;
      if v_limits ? v_slot then
        v_limit := (v_limits ->> v_slot)::integer;
        if p_slot = '*' or p_slot = v_slot then
          if v_limit = 0 and not (v_slot = any(v_zero)) then continue; end if;
          v_entry := jsonb_set(v_entry, array[v_field], to_jsonb(v_limit));
        else
          v_new_slot := v_prefix || (jsonb_array_length(v_result) + 1)::text;
          v_remaining := v_remaining || jsonb_build_object(v_new_slot, v_limit);
          if v_slot = any(v_zero) then v_kept := array_append(v_kept, v_new_slot); end if;
        end if;
      end if;
      v_result := v_result || jsonb_build_array(v_entry);
    end loop;

    if v_list = 'roles' and v_result = '[]'::jsonb then
      raise exception 'Falta o papel original. Restaure a ficha anterior à troca de papel.'
        using errcode = '22023';
    end if;
    v_sheet := jsonb_set(v_sheet, array[v_list], v_result);
  end loop;

  if v_sheet is not distinct from v_row.sheet then
    raise exception 'Confira as pendências da ficha.' using errcode = '22023';
  end if;

  update public.characters set sheet = v_sheet
  where id = v_row.id and version = p_version
  returning version into v_version;

  if not found then
    raise exception 'A ficha mudou. Confira os aumentos de novo.' using errcode = '40001';
  end if;

  -- A posição exata é conhecida aqui, inclusive para especialidades repetidas.
  if v_remaining = '{}'::jsonb then
    delete from private.cp_unpaid_progress where character_id = v_row.id;
  else
    insert into private.cp_unpaid_progress (character_id, limits, kept_zero)
    values (v_row.id, v_remaining, v_kept)
    on conflict (character_id) do update
      set limits = excluded.limits, kept_zero = excluded.kept_zero;
  end if;

  return v_version;
end;
$$;

revoke all on function public.cp_undo_ip(uuid, integer, text) from public, anon;
grant execute on function public.cp_undo_ip(uuid, integer, text) to authenticated, service_role;

-- Os bilhetes do Muse continuam sujeitos à permissão da operação.
do $$
declare
  v_sql text := pg_get_functiondef('public.api_scope_for(text,text)'::regprocedure);
  v_marker text := 'obj := substr(target, 5);';
begin
  if strpos(v_sql, v_marker) = 0 then
    raise exception 'Definição inesperada das permissões da API.';
  end if;
  execute replace(v_sql, v_marker, $part$
    obj := substr(target, 5);
    if obj = 'cp_ip_state' then return 'ler'; end if;
    if obj = 'cp_undo_ip' then return 'personagens'; end if;$part$);
end;
$$;
