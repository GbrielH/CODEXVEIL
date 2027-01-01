-- Cyberpunk RED: a evolução do jogador exige o gasto exato de PM.
-- Fora da mesa, guardamos os limites anteriores aos ganhos gratuitos.
create table private.cp_unpaid_progress (
  character_id uuid primary key references public.characters (id) on delete cascade,
  limits jsonb not null check (jsonb_typeof(limits) = 'object')
);

alter table private.cp_unpaid_progress enable row level security;
revoke all on table private.cp_unpaid_progress from public, anon, authenticated;

-- Mesmos valores padrão do esquema da ficha. Não reescreve a ficha salva.
create or replace function private.cp_ip_progress(p_sheet jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_roles jsonb := coalesce(p_sheet -> 'roles', '[{"role":"solo","rank":4}]'::jsonb);
  v_skills jsonb := coalesce(p_sheet -> 'skills', '[]'::jsonb);
  v_result_roles jsonb := '[]'::jsonb;
  v_result_skills jsonb := '[]'::jsonb;
  v_item jsonb;
  v_value jsonb;
  v_specialty text;
begin
  if jsonb_typeof(v_roles) is distinct from 'array'
    or jsonb_typeof(v_skills) is distinct from 'array'
  then return null; end if;

  if jsonb_array_length(v_roles) not between 1 and 10
    or jsonb_array_length(v_skills) > 120
  then return null; end if;

  for v_item in select value from jsonb_array_elements(v_roles) loop
    v_value := coalesce(v_item -> 'rank', '4'::jsonb);
    if jsonb_typeof(v_item -> 'role') is distinct from 'string'
      or btrim(v_item ->> 'role') = ''
      or jsonb_typeof(v_value) is distinct from 'number'
    then return null; end if;
    if v_value::numeric not between 1 and 10
      or trunc(v_value::numeric) <> v_value::numeric
    then return null; end if;

    v_result_roles := v_result_roles || jsonb_build_array(
      jsonb_build_object('role', v_item -> 'role', 'rank', v_value)
    );
  end loop;

  for v_item in select value from jsonb_array_elements(v_skills) loop
    v_value := coalesce(v_item -> 'level', '0'::jsonb);
    if jsonb_typeof(v_item -> 'skill') is distinct from 'string'
      or btrim(v_item ->> 'skill') = ''
      or jsonb_typeof(v_value) is distinct from 'number'
      or (v_item ? 'specialty' and jsonb_typeof(v_item -> 'specialty') <> 'string')
    then return null; end if;
    if v_value::numeric not between 0 and 10
      or trunc(v_value::numeric) <> v_value::numeric
    then return null; end if;

    v_specialty := btrim(coalesce(v_item ->> 'specialty', ''));
    if char_length(v_specialty) > 80 then return null; end if;
    v_result_skills := v_result_skills || jsonb_build_array(
      jsonb_build_object(
        'skill', v_item -> 'skill', 'level', v_value, 'specialty', v_specialty
      )
    );
  end loop;

  return jsonb_build_object('roles', v_result_roles, 'skills', v_result_skills);
end;
$$;

revoke all on function private.cp_ip_progress(jsonb) from public, anon, authenticated;

-- Casa primeiro as entradas de mesmo nome, inclusive as repetidas.
-- Só as que sobraram podem representar uma troca de especialidade.
-- Cada entrada antiga serve uma única vez, mesmo que a lista mude de ordem.
create or replace function private.cp_ip_unpaid(
  p_before jsonb,
  p_after jsonb,
  p_limits jsonb,
  p_paid boolean
)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  with sheets as (
    select false as newer, p_before as sheet
    union all
    select true, p_after
  ),
  entries as (
    select s.newer, 's'::text as kind, e.item ->> 'skill' as code,
      e.item ->> 'specialty' as label, (e.item -> 'level')::integer as amount,
      e.pos, 's' || e.pos::text as slot
    from sheets s
    cross join lateral jsonb_array_elements(s.sheet -> 'skills')
      with ordinality as e(item, pos)
    union all
    select s.newer, 'r', e.item ->> 'role', '', (e.item -> 'rank')::integer,
      e.pos, 'r' || e.pos::text
    from sheets s
    cross join lateral jsonb_array_elements(s.sheet -> 'roles')
      with ordinality as e(item, pos)
  ),
  numbered as (
    select e.*, row_number() over (
      partition by newer, kind, code, label order by pos
    ) as occurrence
    from entries e
  ),
  matched as (
    select n.*, count(*) over (
      partition by kind, code, label, occurrence
    ) = 2 as kept
    from numbered n
  ),
  paired as (
    select m.*, row_number() over (
      partition by newer, kind, code, kept, case when kept then label end
      order by case when kept then occurrence end, amount desc, pos
    ) as pair_number
    from matched m
  ),
  compared as (
    select n.slot, n.amount,
      coalesce(
        (p_limits ->> o.slot)::integer,
        case when p_paid then n.amount else coalesce(o.amount, 0) end
      ) as allowed
    from paired n
    left join paired o on not o.newer
      and o.kind = n.kind and o.code = n.code and o.kept = n.kept
      and o.pair_number = n.pair_number
      and (
        (n.kept and o.label = n.label)
        or (not n.kept and n.kind = 's' and n.occurrence = 1 and o.occurrence = 1)
      )
    where n.newer
  )
  select coalesce(
    jsonb_object_agg(slot, allowed) filter (where amount > allowed),
    '{}'::jsonb
  )
  from compared;
$$;

revoke all on function private.cp_ip_unpaid(jsonb, jsonb, jsonb, boolean)
  from public, anon, authenticated;

create or replace function private.cp_guard_ip()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old integer;
  v_next integer;
  v_cost integer;
  v_gm boolean;
  v_changed boolean;
  v_before jsonb;
  v_after jsonb;
  v_limits jsonb := '{}'::jsonb;
  v_pending jsonb;
begin
  if new.system_id <> 'cyberpunk-red' then return new; end if;

  if tg_op = 'INSERT' then
    if new.sheet ? 'improvementPoints'
      and new.sheet -> 'improvementPoints' is distinct from '0'::jsonb
    then
      raise exception 'Os PM são concedidos pelo mestre.' using errcode = '42501';
    end if;
    return new;
  end if;

  -- O vínculo pode mudar sem que a chamada envie a ficha.
  if old.campaign_id is null then
    select u.limits into v_limits
    from private.cp_unpaid_progress u
    where u.character_id = old.id;
    v_limits := coalesce(v_limits, '{}'::jsonb);

    if new.campaign_id is not null and v_limits <> '{}'::jsonb then
      raise exception
        'Desfaça os aumentos sem PM antes de entrar na campanha. O mestre pode aplicá-los depois.'
        using errcode = '42501', hint = 'CVIP';
    end if;
  end if;

  if new.sheet is not distinct from old.sheet then return new; end if;

  -- Clientes antigos podem omitir os PM ou uma das listas.
  if not new.sheet ? 'improvementPoints' and old.sheet ? 'improvementPoints' then
    new.sheet := new.sheet || jsonb_build_object(
      'improvementPoints', old.sheet -> 'improvementPoints'
    );
  end if;
  if not new.sheet ? 'skills' and old.sheet ? 'skills' then
    new.sheet := new.sheet || jsonb_build_object('skills', old.sheet -> 'skills');
  end if;
  if not new.sheet ? 'roles' and old.sheet ? 'roles' then
    new.sheet := new.sheet || jsonb_build_object('roles', old.sheet -> 'roles');
  end if;

  v_old := private.cp_int(old.sheet -> 'improvementPoints', 0);
  if new.sheet ? 'improvementPoints' then
    if jsonb_typeof(new.sheet -> 'improvementPoints') is distinct from 'number' then
      raise exception 'Total de PM inválido.' using errcode = '22023';
    end if;
    if (new.sheet -> 'improvementPoints')::numeric not between 0 and 1000000 then
      raise exception 'Total de PM inválido.' using errcode = '22023';
    end if;
  end if;
  v_next := private.cp_int(new.sheet -> 'improvementPoints', 0);
  if new.sheet ? 'improvementPoints'
    and new.sheet -> 'improvementPoints' is distinct from to_jsonb(v_next)
  then
    raise exception 'Total de PM inválido.' using errcode = '22023';
  end if;

  v_gm := old.campaign_id is not null
    and old.campaign_id is not distinct from new.campaign_id
    and private.can_manage_campaign(old.campaign_id);

  -- Mantém a autorização e o histórico da concessão original.
  if v_next > v_old then
    if not v_gm or not exists (
      select 1 from private.cp_ip_history h
      where h.character_id = old.id and h.campaign_id = old.campaign_id
        and h.author_id = auth.uid() and h.previous_version = old.version
        and h.transaction_id = txid_current()
        and h.amount = v_next - v_old and h.balance = v_next
    ) then
      raise exception 'Só o mestre concede PM, com motivo.' using errcode = '42501';
    end if;
  end if;

  v_changed := new.sheet -> 'skills' is distinct from old.sheet -> 'skills'
    or new.sheet -> 'roles' is distinct from old.sheet -> 'roles';

  -- Não exige a conversão de fichas antigas para salvar dados sem relação com a evolução.
  if not v_changed and v_next >= v_old then return new; end if;

  -- Inclui a transferência de corpo e a volta ao corpo anterior.
  if v_gm and v_next >= v_old then return new; end if;

  v_before := private.cp_ip_progress(old.sheet);
  v_after := private.cp_ip_progress(new.sheet);
  if v_before is null or v_after is null then
    raise exception 'Confira os níveis das perícias e os postos dos papéis.'
      using errcode = '42501', hint = 'CVIP';
  end if;

  -- Um gasto compra exatamente um avanço válido, conforme as regras já publicadas.
  if v_next < v_old then
    v_cost := private.cp_ip_step(v_before, v_after);
    if v_cost = 0 or v_cost <> v_old - v_next then
      raise exception 'Gaste o valor exato de PM para subir uma perícia ou um posto de cada vez.'
        using errcode = '42501', hint = 'CVIP';
    end if;
  end if;

  if old.campaign_id is not null or new.campaign_id is not null then
    if v_next = v_old
      and private.cp_ip_unpaid(v_before, v_after, '{}'::jsonb, false) <> '{}'::jsonb
    then
      raise exception 'Use a tela de Evolução para gastar PM ou peça o ajuste ao mestre.'
        using errcode = '42501', hint = 'CVIP';
    end if;
    return new;
  end if;

  -- Ficha avulsa ou da Biblioteca: edição livre, sem transportar ganhos grátis à mesa.
  -- A pendência acompanha a entrada, inclusive após uma troca de nome ou de posição.
  v_pending := private.cp_ip_unpaid(v_before, v_after, v_limits, v_next < v_old);
  if v_pending = '{}'::jsonb then
    if v_limits <> '{}'::jsonb then
      delete from private.cp_unpaid_progress where character_id = old.id;
    end if;
  elsif v_pending is distinct from v_limits then
    insert into private.cp_unpaid_progress (character_id, limits)
    values (old.id, v_pending)
    on conflict (character_id) do update set limits = excluded.limits;
  end if;

  return new;
end;
$$;

revoke all on function private.cp_guard_ip() from public, anon, authenticated;

create or replace trigger characters_00_guard_ip
  before insert or update of sheet, campaign_id on public.characters
  for each row execute function private.cp_guard_ip();
