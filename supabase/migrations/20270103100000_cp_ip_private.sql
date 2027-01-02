-- PM pertencem ao personagem, inclusive fora de campanha e durante a troca de corpo.
-- A Humanidade continua com a política exclusiva do mestre.
begin;

lock table public.characters in access exclusive mode;

create table if not exists public.character_ip (
  character_id uuid primary key references public.characters(id) on delete cascade,
  balance integer not null default 0 check (balance between 0 and 1000000)
);

alter table public.character_ip enable row level security;
revoke all on public.character_ip from public, anon, authenticated;
grant select on public.character_ip to authenticated;
grant all on public.character_ip to service_role;

drop policy if exists "Dono e mestre leem os PM" on public.character_ip;
create policy "Dono e mestre leem os PM"
  on public.character_ip for select to authenticated
  using (
    private.owns_character(character_id)
    or private.can_read_character_secrets(character_id)
  );

-- Não converte silenciosamente um valor antigo inválido ou conflitante.
do $$
begin
  if exists (
    select 1
    from public.characters c
    where c.system_id = 'cyberpunk-red'
      and c.sheet ? 'improvementPoints'
      and case
        when jsonb_typeof(c.sheet -> 'improvementPoints') = 'number' then
          (c.sheet ->> 'improvementPoints')::numeric not between 0 and 1000000
          or trunc((c.sheet ->> 'improvementPoints')::numeric)
            <> (c.sheet ->> 'improvementPoints')::numeric
        else true
      end
  ) then
    raise exception 'Há um saldo antigo de PM inválido. Confira antes de continuar.';
  end if;

  if exists (
    select 1
    from public.characters c
    join public.character_ip i on i.character_id = c.id
    where c.system_id = 'cyberpunk-red'
      and c.sheet ? 'improvementPoints'
      and c.sheet -> 'improvementPoints' is distinct from to_jsonb(i.balance)
  ) then
    raise exception 'Há dois saldos diferentes de PM para a mesma ficha.';
  end if;
end;
$$;

insert into public.character_ip (character_id, balance)
select c.id, private.cp_int(c.sheet -> 'improvementPoints', 0)
from public.characters c
where c.system_id = 'cyberpunk-red'
on conflict (character_id) do nothing;

-- Guarda os valores históricos antigos sem publicá-los nem usá-los para restaurar saldo.
create table if not exists private.cp_ip_legacy (
  id uuid primary key default gen_random_uuid(),
  snapshot_id uuid unique references public.character_snapshots(id) on delete cascade,
  transfer_id uuid unique references public.body_transfers(id) on delete cascade,
  data jsonb not null,
  check (num_nonnulls(snapshot_id, transfer_id) = 1)
);

alter table private.cp_ip_legacy enable row level security;
revoke all on private.cp_ip_legacy from public, anon, authenticated;

insert into private.cp_ip_legacy (snapshot_id, data)
select s.id, jsonb_strip_nulls(jsonb_build_object(
  'sheet', s.sheet -> 'improvementPoints',
  'secret', x.data -> 'improvementPoints'
))
from public.character_snapshots s
join public.characters c on c.id = s.character_id
left join public.character_snapshot_secrets x on x.snapshot_id = s.id
where c.system_id = 'cyberpunk-red'
  and (s.sheet ? 'improvementPoints' or x.data ? 'improvementPoints')
on conflict (snapshot_id) do nothing;

insert into private.cp_ip_legacy (transfer_id, data)
select t.id, jsonb_strip_nulls(jsonb_build_object(
  'sheet', t.before_sheet -> 'improvementPoints',
  'secret', t.before_secrets -> 'improvementPoints'
))
from public.body_transfers t
where t.before_sheet ? 'improvementPoints'
  or t.before_secrets ? 'improvementPoints'
on conflict (transfer_id) do nothing;

-- Não dispara evolução, dinheiro, Humanidade ou criação de versões durante a conversão.
alter table public.characters disable trigger user;

update public.characters c
set sheet = c.sheet - 'improvementPoints' - 'ipTarget',
    version = c.version + 1,
    updated_at = now()
where c.system_id = 'cyberpunk-red'
  and c.sheet ?| array['improvementPoints', 'ipTarget'];

alter table public.characters enable trigger user;

update public.character_snapshots s
set sheet = s.sheet - 'improvementPoints' - 'ipTarget'
from public.characters c
where c.id = s.character_id and c.system_id = 'cyberpunk-red'
  and s.sheet ?| array['improvementPoints', 'ipTarget'];

update public.character_snapshot_secrets x
set data = x.data - 'improvementPoints' - 'ipTarget'
from public.character_snapshots s
join public.characters c on c.id = s.character_id
where x.snapshot_id = s.id and c.system_id = 'cyberpunk-red'
  and x.data ?| array['improvementPoints', 'ipTarget'];

update public.character_secrets x
set data = x.data - 'improvementPoints' - 'ipTarget'
from public.characters c
where c.id = x.character_id and c.system_id = 'cyberpunk-red'
  and x.data ?| array['improvementPoints', 'ipTarget'];

update public.body_transfers
set before_sheet = before_sheet - 'improvementPoints' - 'ipTarget',
    before_secrets = before_secrets - 'improvementPoints' - 'ipTarget'
where before_sheet ?| array['improvementPoints', 'ipTarget']
   or before_secrets ?| array['improvementPoints', 'ipTarget'];

-- Mesmo uma futura alteração nos gatilhos não pode publicar os PM na linha.
alter table public.characters
  drop constraint if exists characters_cp_private_ip;

alter table public.characters
  add constraint characters_cp_private_ip check (
    system_id <> 'cyberpunk-red'
    or not (sheet ?| array['improvementPoints', 'ipTarget'])
  );

-- A criação por RPC já zera o campo antigo ao copiar outra ficha.
-- A linha de PM nasce somente depois de a inserção ter sido aceita.
create or replace function private.cp_create_ip()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.character_ip (character_id) values (new.id);
  return new;
end;
$$;

revoke all on function private.cp_create_ip() from public, anon, authenticated;

create or replace trigger characters_cp_create_ip
  after insert on public.characters
  for each row when (new.system_id = 'cyberpunk-red')
  execute function private.cp_create_ip();

-- A lista continua restrita aos jogadores da campanha.
create or replace view private.cp_roster as
select c.id, c.campaign_id, c.owner_id, c.name, c.portrait_path,
  i.balance as points
from public.characters c
join public.character_ip i on i.character_id = c.id
join public.campaign_members m
  on m.campaign_id = c.campaign_id and m.user_id = c.owner_id
join public.campaigns a on a.id = c.campaign_id
where c.system_id = 'cyberpunk-red' and a.system_id = 'cyberpunk-red'
  and c.npc_campaign_id is null and m.role = 'player';

revoke all on private.cp_roster from public, anon, authenticated;

-- Guarda de 20270101100000. ipTarget é o saldo solicitado pelo cliente atualizado.
-- O campo antigo nunca autoriza um débito, inclusive quando seu valor é zero.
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
    if (new.sheet ? 'improvementPoints'
        and new.sheet -> 'improvementPoints' is distinct from '0'::jsonb)
      or (new.sheet ? 'ipTarget'
        and new.sheet -> 'ipTarget' is distinct from '0'::jsonb)
    then
      raise exception 'Os PM são concedidos pelo mestre.' using errcode = '42501';
    end if;
    new.sheet := new.sheet - 'improvementPoints' - 'ipTarget';
    return new;
  end if;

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

  -- A linha da ficha já está bloqueada. A ordem é sempre ficha, depois saldo.
  select i.balance into strict v_old
  from public.character_ip i
  where i.character_id = old.id
  for update;

  -- O cliente antigo pode completar campos padrão sem comprar um aumento.
  if new.sheet ? 'improvementPoints'
    and (
      new.sheet -> 'improvementPoints' is distinct from to_jsonb(v_old)
      or (old.campaign_id is null and old.npc_campaign_id is null)
    )
    and (
      (new.sheet ? 'skills' and new.sheet -> 'skills' is distinct from old.sheet -> 'skills')
      or (new.sheet ? 'roles' and new.sheet -> 'roles' is distinct from old.sheet -> 'roles')
    )
  then
    v_before := private.cp_ip_progress(old.sheet);
    v_after := private.cp_ip_progress(old.sheet || new.sheet);
    if v_before is null or v_after is null
      or private.cp_ip_unpaid(v_before, v_after, '{}'::jsonb, false) <> '{}'::jsonb
    then
      raise exception 'Atualize o site ou o aplicativo e abra a ficha de novo.'
        using errcode = '42501', hint = 'CVIP';
    end if;
  end if;
  new.sheet := new.sheet - 'improvementPoints';

  v_next := v_old;
  if new.sheet ? 'ipTarget' then
    if jsonb_typeof(new.sheet -> 'ipTarget') is distinct from 'number' then
      raise exception 'Total de PM inválido.' using errcode = '22023';
    end if;
    if (new.sheet ->> 'ipTarget')::numeric not between 0 and 1000000 then
      raise exception 'Total de PM inválido.' using errcode = '22023';
    end if;
    v_next := private.cp_int(new.sheet -> 'ipTarget', 0);
    if new.sheet -> 'ipTarget' is distinct from to_jsonb(v_next) then
      raise exception 'Total de PM inválido.' using errcode = '22023';
    end if;
    if v_next = v_old then
      new.sheet := new.sheet - 'ipTarget';
    end if;
  end if;

  if new.sheet is not distinct from old.sheet then return new; end if;

  if not new.sheet ? 'skills' and old.sheet ? 'skills' then
    new.sheet := new.sheet || jsonb_build_object('skills', old.sheet -> 'skills');
  end if;
  if not new.sheet ? 'roles' and old.sheet ? 'roles' then
    new.sheet := new.sheet || jsonb_build_object('roles', old.sheet -> 'roles');
  end if;

  v_gm := old.campaign_id is not null
    and old.campaign_id is not distinct from new.campaign_id
    and private.can_manage_campaign(old.campaign_id);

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

  if not v_changed and v_next >= v_old then return new; end if;

  -- O mestre pode corrigir a ficha e trocar o corpo sem comprar perícias.
  if v_gm and v_next >= v_old then return new; end if;

  v_before := private.cp_ip_progress(old.sheet);
  v_after := private.cp_ip_progress(new.sheet);
  if v_before is null or v_after is null then
    raise exception 'Confira os níveis das perícias e os postos dos papéis.'
      using errcode = '42501', hint = 'CVIP';
  end if;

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

-- Registro de 20270102100000. Executa depois de characters_before_write.
-- A versão já avançou quando há concessão. O campo transitório sai antes da gravação.
create or replace function private.cp_record_ip()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_old integer := 0;
  v_next integer := 0;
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

  if new.sheet ? 'ipTarget' then
    select account.balance into strict v_old
    from public.character_ip account
    where account.character_id = old.id
    for update;

    v_next := private.cp_int(new.sheet -> 'ipTarget', 0);
    new.sheet := new.sheet - 'ipTarget';

    update public.character_ip
    set balance = v_next
    where character_id = old.id and balance = v_old;

    if not found then
      raise exception 'O saldo mudou. Abra a ficha de novo.' using errcode = '40001';
    end if;
  end if;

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

create or replace trigger characters_cp_record_ip
  before update of sheet on public.characters
  for each row execute function private.cp_record_ip();

-- Concessão de 20261231400000. O histórico continua autorizando a operação inteira.
create or replace function public.cp_award_ip(
  p_campaign_id uuid,
  p_awards jsonb,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.characters;
  v_amount integer;
  v_balance integer;
  v_count integer := 0;
  v_expected integer;
begin
  if not private.can_manage_campaign(p_campaign_id) or not exists (
    select 1 from public.campaigns a
    where a.id = p_campaign_id and a.system_id = 'cyberpunk-red'
  ) then
    raise exception 'Só o mestre concede PM.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_awards) is distinct from 'object' or p_awards = '{}'::jsonb
    or p_reason is null or char_length(btrim(p_reason)) not between 1 and 200
    or not private.is_single_line(p_reason)
  then
    raise exception 'Informe os PM e o motivo.' using errcode = '22023';
  end if;
  select count(*) into v_expected from jsonb_object_keys(p_awards);

  for v_row in
    select c.* from public.characters c
    join private.cp_roster p on p.id = c.id
    where c.campaign_id = p_campaign_id and p_awards ? c.id::text
    order by c.id for update of c
  loop
    v_amount := private.cp_int(p_awards -> v_row.id::text, 0);
    if v_amount not between 1 and 1000000
      or p_awards -> v_row.id::text is distinct from to_jsonb(v_amount)
    then
      raise exception 'Use uma quantidade inteira e positiva de PM.' using errcode = '22023';
    end if;

    select i.balance into strict v_balance
    from public.character_ip i
    where i.character_id = v_row.id
    for update;

    v_balance := v_balance + v_amount;
    if v_balance > 1000000 then
      raise exception 'O total ultrapassaria o limite da ficha.' using errcode = 'CVTRN';
    end if;

    insert into private.cp_ip_history (
      campaign_id, character_id, author_id, amount, balance, reason, previous_version
    ) values (
      p_campaign_id, v_row.id, auth.uid(), v_amount, v_balance, btrim(p_reason), v_row.version
    );

    update public.characters
    set sheet = sheet || jsonb_build_object('ipTarget', v_balance)
    where id = v_row.id;

    v_count := v_count + 1;
  end loop;
  if v_count <> v_expected then
    raise exception 'Há personagens fora desta campanha.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.cp_award_ip(uuid, jsonb, text) from public, anon;
grant execute on function public.cp_award_ip(uuid, jsonb, text) to authenticated, service_role;

-- Leitura de 20270102100000. Permissão de editar e permissão de ler são independentes.
create or replace function public.cp_ip_state(p_character_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_row public.characters;
  v_owner boolean;
  v_balance integer;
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
  v_owner := coalesce(v_row.owner_id = auth.uid(), false);
  if not v_owner and not private.can_read_character_secrets(v_row.id) then
    return null;
  end if;

  select i.balance into strict v_balance
  from public.character_ip i where i.character_id = v_row.id;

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
    'balance', v_balance,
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

-- A transferência e a volta usam o saldo atual, nunca o da cópia ou do receptáculo.
create or replace function private.write_swapped_body(
  p_character_id uuid, p_sheet jsonb, p_hp_current integer, p_hp_max integer
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version integer;
begin
  if jsonb_typeof(p_sheet) is distinct from 'object'
    or p_sheet #> '{humanity,full}' is distinct from 'true'::jsonb
    or p_hp_max is null or p_hp_max < 1 or p_hp_current is null
  then
    raise exception 'Mande a ficha completa e os Pontos de Vida.' using errcode = '22023';
  end if;
  update public.characters
  set sheet = p_sheet - 'improvementPoints' - 'ipTarget'
  where id = p_character_id returning version into v_version;

  update public.character_resources
    set max = p_hp_max, current = greatest(0, least(p_hp_current, p_hp_max))
    where character_id = p_character_id and key = 'pv';
  return v_version;
end;
$$;

revoke all on function private.write_swapped_body(uuid, jsonb, integer, integer)
  from public, anon, authenticated;

commit;
