-- Cyberpunk RED: contatos, pontos de melhoria e projeção dos dados do mestre.

create table private.cp_contact_releases (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  creature_id uuid references public.creatures(id) on delete cascade,
  npc_id uuid references public.characters(id) on delete cascade,
  public_line text not null check (
    char_length(btrim(public_line)) between 1 and 200
    and private.is_single_line(public_line)
  ),
  everyone boolean not null,
  recipients uuid[] not null default '{}',
  check (num_nonnulls(creature_id, npc_id) = 1),
  check (everyone or cardinality(recipients) > 0),
  unique (campaign_id, creature_id),
  unique (campaign_id, npc_id)
);

create table private.cp_contact_deliveries (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  recipient_id uuid not null references public.characters(id) on delete cascade,
  sender_id uuid not null references public.characters(id) on delete cascade,
  release_id uuid references private.cp_contact_releases(id) on delete cascade,
  person_id uuid references public.characters(id) on delete cascade,
  sent_at timestamptz not null default now(),
  check (num_nonnulls(release_id, person_id) = 1),
  check (recipient_id <> sender_id),
  unique (recipient_id, release_id),
  unique (recipient_id, person_id)
);

create table private.cp_ip_history (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  amount integer not null check (amount between 1 and 1000000),
  balance integer not null check (balance between 0 and 1000000),
  reason text not null check (
    char_length(btrim(reason)) between 1 and 200 and private.is_single_line(reason)
  ),
  previous_version integer not null,
  transaction_id bigint not null default txid_current(),
  created_at timestamptz not null default now(),
  unique (character_id, previous_version)
);

create index cp_ip_history_campaign_idx
  on private.cp_ip_history(campaign_id, created_at desc);
create index cp_contact_deliveries_release_idx
  on private.cp_contact_deliveries(release_id);
create index cp_contact_deliveries_sender_idx
  on private.cp_contact_deliveries(sender_id);
create index cp_contact_deliveries_person_idx
  on private.cp_contact_deliveries(person_id);

alter table private.cp_contact_releases enable row level security;
alter table private.cp_contact_deliveries enable row level security;
alter table private.cp_ip_history enable row level security;

revoke all on private.cp_contact_releases, private.cp_contact_deliveries,
  private.cp_ip_history from public, anon, authenticated;

-- A lista de destinatários nunca inclui fichas da Biblioteca.
create view private.cp_roster as
select c.id, c.campaign_id, c.owner_id, c.name, c.portrait_path,
  private.cp_int(c.sheet -> 'improvementPoints', 0) as points
from public.characters c
join public.campaign_members m
  on m.campaign_id = c.campaign_id and m.user_id = c.owner_id
join public.campaigns a on a.id = c.campaign_id
where c.system_id = 'cyberpunk-red' and a.system_id = 'cyberpunk-red'
  and c.npc_campaign_id is null and m.role = 'player';

-- Projeção explícita. Não há descrição, ficha, estatísticas ou notas aqui.
create view private.cp_contact_sources as
select c.campaign_id, c.id, false as full_sheet, c.name, c.image_path as photo,
  null::uuid as owner_id
from public.creatures c
where c.kind = 'npc' and c.npc_character_id is null
union all
select c.npc_campaign_id, c.id, true, c.name, coalesce(c.token_path, c.portrait_path),
  c.owner_id
from public.characters c
where c.npc_campaign_id is not null and c.campaign_id is null
  and c.system_id = 'cyberpunk-red' and c.npc_kind = 'npc';

create view private.cp_visible_contacts as
select p.id as recipient_id, p.owner_id, p.campaign_id, r.id as contact_id,
  s.name, s.photo, r.public_line, sender.name as sent_by, false as personal
from private.cp_roster p
join private.cp_contact_releases r on r.campaign_id = p.campaign_id
join private.cp_contact_sources s
  on s.campaign_id = r.campaign_id
  and s.id = coalesce(r.creature_id, r.npc_id)
  and s.full_sheet = (r.npc_id is not null)
left join private.cp_contact_deliveries d
  on d.release_id = r.id and d.recipient_id = p.id and d.campaign_id = p.campaign_id
left join private.cp_roster sender
  on sender.id = d.sender_id and sender.campaign_id = p.campaign_id
where r.everyone or p.id = any(r.recipients) or sender.id is not null
union all
select p.id, p.owner_id, p.campaign_id, person.id, person.name, person.portrait_path,
  ''::text, sender.name, true
from private.cp_contact_deliveries d
join private.cp_roster p
  on p.id = d.recipient_id and p.campaign_id = d.campaign_id
join private.cp_roster person
  on person.id = d.person_id and person.campaign_id = d.campaign_id
join private.cp_roster sender
  on sender.id = d.sender_id and sender.campaign_id = d.campaign_id;

revoke all on private.cp_roster, private.cp_contact_sources,
  private.cp_visible_contacts from public, anon, authenticated;

create function public.cp_contacts(p_character_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_home uuid;
begin
  select p.campaign_id into v_home from private.cp_roster p
  where p.id = p_character_id and p.owner_id = auth.uid();
  if v_home is null then
    raise exception 'Esta agenda é particular.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'contacts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.contact_id, 'name', c.name, 'photo', c.photo,
        'line', c.public_line, 'sentBy', c.sent_by, 'personal', c.personal
      ) order by c.name, c.contact_id)
      from private.cp_visible_contacts c
      where c.recipient_id = p_character_id
    ), '[]'::jsonb),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.name, p.id)
      from private.cp_roster p
      where p.campaign_id = v_home and p.owner_id <> auth.uid()
    ), '[]'::jsonb)
  );
end;
$$;

-- Leitura exclusiva do mestre. A Biblioteca não precisa baixar o histórico de PM.
create function public.cp_desk(p_campaign_id uuid, p_library boolean)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_campaign_gm(p_campaign_id) or not exists (
    select 1 from public.campaigns a
    where a.id = p_campaign_id and a.system_id = 'cyberpunk-red'
  ) then
    return null;
  end if;
  return jsonb_build_object(
    'people', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'points', p.points
      ) order by p.name, p.id)
      from private.cp_roster p where p.campaign_id = p_campaign_id
    ), '[]'::jsonb),
    'sources', case when p_library then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'full', s.full_sheet, 'line', r.public_line,
        'everyone', coalesce(r.everyone, true),
        'recipients', coalesce(r.recipients, '{}'::uuid[])
      ))
      from private.cp_contact_sources s
      left join private.cp_contact_releases r
        on r.campaign_id = s.campaign_id
        and coalesce(r.creature_id, r.npc_id) = s.id
        and (r.npc_id is not null) = s.full_sheet
      where s.campaign_id = p_campaign_id
        and (s.owner_id is null or s.owner_id = auth.uid())
    ), '[]'::jsonb) else '[]'::jsonb end,
    'history', case when not p_library then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', h.id, 'name', c.name, 'amount', h.amount, 'balance', h.balance,
        'reason', h.reason, 'at', h.created_at
      ) order by h.created_at desc, h.id)
      from private.cp_ip_history h
      join public.characters c on c.id = h.character_id and c.campaign_id = h.campaign_id
      where h.campaign_id = p_campaign_id
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end;
$$;

create function public.cp_release_contact(
  p_campaign_id uuid,
  p_source_id uuid,
  p_full boolean,
  p_line text,
  p_everyone boolean,
  p_recipients uuid[],
  p_remove boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_previous private.cp_contact_releases;
  v_people uuid[];
begin
  if not private.can_manage_campaign(p_campaign_id) or not exists (
    select 1 from public.campaigns a
    where a.id = p_campaign_id and a.system_id = 'cyberpunk-red'
  ) then
    raise exception 'Só o mestre libera contatos.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('cp-contact:' || p_source_id::text, 0));
  if not exists (
    select 1 from private.cp_contact_sources s
    where s.campaign_id = p_campaign_id and s.id = p_source_id
      and s.full_sheet = p_full and (s.owner_id is null or s.owner_id = auth.uid())
  ) then
    raise exception 'Pessoa indisponível.' using errcode = '42501';
  end if;

  select * into v_previous from private.cp_contact_releases r
  where r.campaign_id = p_campaign_id
    and coalesce(r.creature_id, r.npc_id) = p_source_id
    and (r.npc_id is not null) = p_full
  for update;
  if p_remove then
    delete from private.cp_contact_releases where id = v_previous.id;
    return;
  end if;
  if p_line is null or char_length(btrim(p_line)) not between 1 and 200
    or not private.is_single_line(p_line) or p_everyone is null
  then
    raise exception 'Escreva uma linha pública de até 200 caracteres.' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct x order by x), '{}'::uuid[]) into v_people
  from unnest(coalesce(p_recipients, '{}'::uuid[])) x;
  if p_everyone then
    v_people := '{}';
  elsif cardinality(v_people) = 0 or exists (
    select 1 from unnest(v_people) x where not exists (
      select 1 from private.cp_roster p where p.id = x and p.campaign_id = p_campaign_id
    )
  ) then
    raise exception 'Escolha personagens desta campanha.' using errcode = '22023';
  end if;
  if v_previous.id is not null and v_previous.everyone = p_everyone
    and v_previous.recipients = v_people
  then
    update private.cp_contact_releases set public_line = btrim(p_line)
    where id = v_previous.id;
    return;
  end if;
  -- Alterar o público invalida todos os repasses da autorização anterior.
  delete from private.cp_contact_releases where id = v_previous.id;
  insert into private.cp_contact_releases (
    campaign_id, creature_id, npc_id, public_line, everyone, recipients
  ) values (
    p_campaign_id, case when not p_full then p_source_id end,
    case when p_full then p_source_id end, btrim(p_line), p_everyone, v_people
  );
end;
$$;

create function public.cp_send_contact(p_from uuid, p_to uuid, p_contact uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_home uuid;
  v_personal boolean;
begin
  select p.campaign_id into v_home from private.cp_roster p
  where p.id = p_from and p.owner_id = auth.uid();
  if v_home is null or not private.can_participate(v_home) or not exists (
    select 1 from private.cp_roster p
    where p.id = p_to and p.campaign_id = v_home and p.owner_id <> auth.uid()
  ) then
    raise exception 'Escolha outro jogador desta campanha.' using errcode = '42501';
  end if;
  if p_contact = p_from then
    v_personal := true;
  else
    select c.personal into v_personal from private.cp_visible_contacts c
    where c.recipient_id = p_from and c.contact_id = p_contact;
    if not found then
      raise exception 'Contato indisponível.' using errcode = '42501';
    end if;
  end if;
  if not v_personal then
    perform 1 from private.cp_contact_releases r
    where r.id = p_contact and r.campaign_id = v_home for share;
    if not found then
      raise exception 'Contato indisponível.' using errcode = '42501';
    end if;
  end if;
  if p_to = p_contact or exists (
    select 1 from private.cp_visible_contacts c
    where c.recipient_id = p_to and c.contact_id = p_contact
  ) then
    raise exception 'Esse personagem já tem o contato.' using errcode = 'CVTRN';
  end if;
  insert into private.cp_contact_deliveries (
    campaign_id, recipient_id, sender_id, release_id, person_id
  ) values (
    v_home, p_to, p_from, case when not v_personal then p_contact end,
    case when v_personal then p_contact end
  );
end;
$$;

-- Ao sair ou trocar de mesa, a ficha deixa de participar dos repasses antigos.
create function private.cp_clear_contacts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.campaign_id is distinct from new.campaign_id then
    delete from private.cp_contact_deliveries
    where recipient_id = old.id or person_id = old.id or sender_id = old.id;
    delete from private.cp_contact_releases
    where not everyone and recipients = array[old.id];
    update private.cp_contact_releases set recipients = array_remove(recipients, old.id)
    where old.id = any(recipients);
  end if;
  if old.npc_campaign_id is distinct from new.npc_campaign_id
    or old.npc_kind is distinct from new.npc_kind
  then
    delete from private.cp_contact_releases where npc_id = old.id;
  end if;
  return new;
end;
$$;
revoke all on function private.cp_clear_contacts() from public;
create trigger characters_cp_clear_contacts
  after update of campaign_id, npc_campaign_id, npc_kind on public.characters
  for each row execute function private.cp_clear_contacts();

create function private.cp_contact_photo(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.cp_visible_contacts c
    where c.owner_id = auth.uid() and c.photo = p_name
  );
$$;
revoke all on function private.cp_contact_photo(text) from public;
grant execute on function private.cp_contact_photo(text) to authenticated, service_role;
create policy "Foto de um contato recebido"
  on storage.objects for select to authenticated
  using (bucket_id = 'campaign-media' and private.cp_contact_photo(name));

-- Calcula o preço de um único avanço. Zero significa alteração inválida.
create function private.cp_ip_step(p_old jsonb, p_new jsonb)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_roles jsonb := coalesce(p_old -> 'roles', '[{"role":"solo","rank":4}]'::jsonb);
  v_skills jsonb := coalesce(p_old -> 'skills', '[]'::jsonb);
  v_next_roles jsonb := coalesce(p_new -> 'roles', v_roles);
  v_next_skills jsonb := coalesce(p_new -> 'skills', v_skills);
  v_role boolean;
  v_before jsonb;
  v_after jsonb;
  v_item jsonb;
  v_previous jsonb;
  v_key text;
  v_specialty text;
  v_level integer;
  v_price integer := 0;
  i integer;
begin
  if v_roles = v_next_roles and v_skills = v_next_skills then return 0; end if;
  if v_roles <> v_next_roles and v_skills <> v_next_skills then return 0; end if;
  v_role := v_roles <> v_next_roles;
  v_before := case when v_role then v_roles else v_skills end;
  v_after := case when v_role then v_next_roles else v_next_skills end;
  if jsonb_typeof(v_before) <> 'array' or jsonb_typeof(v_after) <> 'array' then
    return 0;
  end if;
  if jsonb_array_length(v_after) not between jsonb_array_length(v_before)
      and jsonb_array_length(v_before) + 1 then return 0; end if;
  for i in 0..jsonb_array_length(v_after) - 1 loop
    v_item := v_after -> i;
    v_previous := v_before -> i;
    if v_item = v_previous then continue; end if;
    if v_price <> 0 or jsonb_typeof(v_item) <> 'object' then return 0; end if;

    if v_role then
      v_key := v_item ->> 'role';
      if v_key is null or v_key not in (
        'rockerboy', 'solo', 'netrunner', 'tech', 'medtech',
        'media', 'lawman', 'exec', 'fixer', 'nomad'
      ) then return 0; end if;
      if v_previous is null and (
        jsonb_array_length(v_before) = 0
        or private.cp_int(v_before -> -1 -> 'rank', 0) < 4
        or exists (select 1 from jsonb_array_elements(v_before) e where e ->> 'role' = v_key)
      ) then return 0; end if;
      if v_previous is not null
        and (v_previous - 'rank') is distinct from (v_item - 'rank')
      then return 0; end if;
      v_level := private.cp_int(v_previous -> 'rank', 0) + 1;
      if v_level not between 1 and 10 or v_item -> 'rank' is distinct from to_jsonb(v_level)
      then return 0; end if;
      v_price := v_level * 60;
    else
      v_key := v_item ->> 'skill';
      v_specialty := coalesce(v_item ->> 'specialty', '');
      if v_key is null or v_key not in (
        'concentration', 'conceal', 'lip-reading', 'perception', 'tracking', 'athletics',
        'contortionist', 'dance', 'endurance', 'resist', 'stealth', 'drive-land',
        'pilot-air', 'pilot-sea', 'riding', 'accounting', 'animal-handling', 'bureaucracy',
        'business', 'composition', 'criminology', 'cryptography', 'deduction', 'education',
        'gamble', 'language', 'library-search', 'local-expert', 'science', 'tactics',
        'wilderness-survival', 'brawling', 'evasion', 'martial-arts', 'melee-weapon',
        'acting', 'play-instrument', 'archery', 'autofire', 'handgun', 'heavy-weapons',
        'shoulder-arms', 'bribery', 'conversation', 'human-perception', 'interrogation',
        'persuasion', 'personal-grooming', 'streetwise', 'trading', 'wardrobe',
        'air-vehicle-tech', 'basic-tech', 'cybertech', 'demolitions',
        'electronics-security', 'first-aid', 'forgery', 'land-vehicle-tech', 'paint-draw',
        'paramedic', 'photography', 'pick-lock', 'pick-pocket', 'sea-vehicle-tech',
        'weaponstech'
      ) then return 0; end if;
      if v_key in ('language', 'local-expert', 'science', 'martial-arts', 'play-instrument')
        and btrim(v_specialty) = '' then return 0; end if;
      if char_length(v_specialty) > 80 then return 0; end if;
      if v_previous is null and exists (
        select 1 from jsonb_array_elements(v_before) e
        where e ->> 'skill' = v_key and coalesce(e ->> 'specialty', '') = v_specialty
      ) then return 0; end if;
      if v_previous is not null and (
        v_previous ->> 'skill' is distinct from v_key
        or coalesce(v_previous ->> 'specialty', '') <> v_specialty
      ) then return 0; end if;
      v_level := private.cp_int(v_previous -> 'level', 0) + 1;
      if v_level not between 1 and 10 or v_item -> 'level' is distinct from to_jsonb(v_level)
      then return 0; end if;
      v_price := v_level * case when v_key in (
        'pilot-air', 'martial-arts', 'autofire', 'heavy-weapons',
        'demolitions', 'electronics-security', 'paramedic'
      ) then 40 else 20 end;
    end if;
  end loop;
  return v_price;
end;
$$;
revoke all on function private.cp_ip_step(jsonb, jsonb) from public;

-- Uma ficha criada a partir de outra começa sem os PM da original.
do $$
declare
  v_sql text := pg_get_functiondef(
    'public.create_character(text,text,uuid,jsonb,jsonb,jsonb,jsonb,jsonb)'::regprocedure
  );
  v_marker text := 'insert into public.characters (name, system_id, campaign_id, sheet)';
begin
  if strpos(v_sql, v_marker) = 0 then
    raise exception 'Definição inesperada da criação de personagem.';
  end if;
  execute replace(v_sql, v_marker, $part$
    if p_system_id = 'cyberpunk-red' and p_sheet ? 'improvementPoints' then
      p_sheet := jsonb_set(p_sheet, '{improvementPoints}', '0'::jsonb);
    end if;
    insert into public.characters (name, system_id, campaign_id, sheet)$part$);
end;
$$;

create function private.cp_guard_ip()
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

  v_old := private.cp_int(old.sheet -> 'improvementPoints', 0);
  if not new.sheet ? 'improvementPoints' and old.sheet ? 'improvementPoints' then
    new.sheet := new.sheet || jsonb_build_object('improvementPoints', v_old);
  end if;
  v_next := private.cp_int(new.sheet -> 'improvementPoints', 0);
  if v_next not between 0 and 1000000 or (
    new.sheet ? 'improvementPoints'
    and new.sheet -> 'improvementPoints' is distinct from to_jsonb(v_next)
  ) then
    raise exception 'Total de PM inválido.' using errcode = '22023';
  end if;

  v_gm := old.campaign_id is not null and private.can_manage_campaign(old.campaign_id);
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
  elsif v_next < v_old then
    v_cost := private.cp_ip_step(old.sheet, new.sheet);
    if v_cost = 0 or v_cost <> v_old - v_next then
      raise exception 'Os PM só podem ser gastos em uma evolução válida.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.cp_guard_ip() from public;
create trigger characters_00_guard_ip
  before insert or update of sheet on public.characters
  for each row execute function private.cp_guard_ip();

create function public.cp_award_ip(p_campaign_id uuid, p_awards jsonb, p_reason text)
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

  -- Ordem fixa para duas concessões simultâneas. Qualquer falha reverte o lote inteiro.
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
    v_balance := private.cp_int(v_row.sheet -> 'improvementPoints', 0) + v_amount;
    if v_balance > 1000000 then
      raise exception 'O total ultrapassaria o limite da ficha.' using errcode = 'CVTRN';
    end if;
    insert into private.cp_ip_history (
      campaign_id, character_id, author_id, amount, balance, reason, previous_version
    ) values (
      p_campaign_id, v_row.id, auth.uid(), v_amount, v_balance, btrim(p_reason), v_row.version
    );
    update public.characters
    set sheet = sheet || jsonb_build_object('improvementPoints', v_balance)
    where id = v_row.id;
    v_count := v_count + 1;
  end loop;
  if v_count <> v_expected then
    raise exception 'Há personagens fora desta campanha.' using errcode = '42501';
  end if;
end;
$$;

-- A tabela original dos livros não entrega o registro completo de cromo por empréstimo.
create policy "Cromo original só para quem lê o material do mestre"
  on public.book_entries as restrictive for select to authenticated
  using (
    kind not in ('cp_cyberware', 'cp_role')
    or private.can_read_book_entry(pack_id, 'cp_gm')
  );

-- A consulta da loja recebe apenas a indicação de custo. O dado fica no banco.
create function public.cp_book_rows(p_pack_ids uuid[], p_kinds text[])
returns setof public.book_entries
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_entry public.book_entries;
  v_gm boolean;
begin
  for v_entry in
    select e.* from public.book_entries e
    where e.pack_id = any(p_pack_ids) and e.kind = any(p_kinds)
      and private.can_read_book_entry(e.pack_id, e.kind)
  loop
    if v_entry.kind in ('cp_cyberware', 'cp_role') then
      select exists (
        select 1 from public.book_packs p
        join public.campaigns c on c.owner_id = p.owner_id
        join public.campaign_members m on m.campaign_id = c.id and m.user_id = auth.uid()
        where coalesce(p.content_pack_id, p.id) = v_entry.pack_id
          and c.system_id = 'cyberpunk-red' and m.role = 'gm'
          and (p.owner_id = auth.uid() or c.character_rules -> 'sourcebooks' ? p.book_key)
      ) into v_gm;
      if not v_gm and v_entry.kind = 'cp_role' then
        v_entry.data := v_entry.data - 'humanityLoss';
      elsif not v_gm then
        v_entry.data := (v_entry.data - 'humanity' - 'dice' - 'humanityLost')
          || jsonb_build_object(
            'costsHumanity', private.cp_int(v_entry.data -> 'humanity', 0) > 0
          );
      end if;
    end if;
    return next v_entry;
  end loop;
end;
$$;

-- A busca do Tomo e da API deve pesquisar o texto já projetado.
do $$
declare
  v_function regprocedure;
  v_sql text;
  v_source text := 'from public.book_entries e cross join words w';
begin
  foreach v_function in array array[
    'public.search_book_entries(uuid[],text[],text,integer)'::regprocedure,
    'public.search_book_entries_page(uuid[],text[],text,integer,integer)'::regprocedure
  ] loop
    v_sql := pg_get_functiondef(v_function);
    if strpos(v_sql, v_source) = 0 then
      raise exception 'Definição de busca inesperada: %', v_function;
    end if;
    execute replace(v_sql, v_source,
      'from public.cp_book_rows(p_pack_ids, p_kinds) e cross join words w');
  end loop;
end;
$$;

-- Resolve a peça pelo livro da campanha, ou pelo exemplar pessoal da ficha avulsa.
create function private.cp_chrome_entry(p_home uuid, p_owner uuid, p_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select e.data
  from public.book_packs p
  left join public.campaigns a on a.id = p_home
  join public.book_entries e on e.pack_id = coalesce(p.content_pack_id, p.id)
  where p.system_id = 'cyberpunk-red' and p.is_ready
    and e.kind = 'cp_cyberware' and e.key = p_key
    and (
      (p_home is null and p.owner_id = p_owner)
      or (p_home is not null and p.owner_id = a.owner_id
        and a.character_rules -> 'sourcebooks' ? p.book_key)
    )
  order by (
    select min(i) from jsonb_array_elements_text(
      case when jsonb_typeof(a.character_rules -> 'sourcebooks') = 'array'
        then a.character_rules -> 'sourcebooks' else '[]'::jsonb end
    ) with ordinality as books(k, i) where k = p.book_key
  ), p.id
  limit 1;
$$;
revoke all on function private.cp_chrome_entry(uuid, uuid, text) from public;

-- Antes da separação da Humanidade, recompõe os dados que não foram enviados ao jogador.
create function private.cp_prepare_chrome()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_piece jsonb;
  v_book jsonb;
  v_pieces jsonb := '[]'::jsonb;
  v_known boolean;
  v_loss integer;
  v_total integer := 0;
  v_catalog boolean := false;
  v_gm boolean;
  v_secret jsonb;
begin
  if new.system_id <> 'cyberpunk-red' then return new; end if;
  v_gm := coalesce(private.is_campaign_gm(new.campaign_id), false)
    or (new.npc_campaign_id is not null and new.owner_id = auth.uid()
      and private.is_campaign_gm(new.npc_campaign_id));

  if tg_op = 'UPDATE' then
    select s.data into v_secret from public.character_secrets s where s.character_id = new.id;
    -- O app anterior do mestre pode devolver null durante uma transferência ativa.
    if not v_gm or not new.sheet ? 'vessel' or (
      new.sheet -> 'vessel' = 'null'::jsonb
      and v_secret ? 'vessel'
      and exists (
        select 1 from public.body_transfers t
        where t.character_id = new.id and t.reverted_at is null
      )
    ) then
      new.sheet := (new.sheet - 'vessel') || case when v_secret ? 'vessel'
        then jsonb_build_object('vessel', v_secret -> 'vessel') else '{}'::jsonb end;
    end if;
  end if;
  if v_gm or jsonb_typeof(new.sheet -> 'cyberware') is distinct from 'array' then
    return new;
  end if;

  for v_piece in select value from jsonb_array_elements(new.sheet -> 'cyberware')
  loop
    if jsonb_typeof(v_piece) <> 'object' then
      v_pieces := v_pieces || jsonb_build_array(v_piece);
      continue;
    end if;
    v_piece := v_piece - 'costsHumanity';
    v_known := tg_op = 'UPDATE' and exists (
      select 1 from jsonb_array_elements(
        case when jsonb_typeof(old.sheet -> 'cyberware') = 'array'
          then old.sheet -> 'cyberware' else '[]'::jsonb end
      ) e
      where e ->> 'id' = v_piece ->> 'id'
        and e ->> 'key' is not distinct from v_piece ->> 'key'
        and coalesce(e ->> 'grade', 'comum') = coalesce(v_piece ->> 'grade', 'comum')
    );
    if v_known then
      v_piece := v_piece - 'humanityDice' - 'humanityLost';
    else
      v_book := private.cp_chrome_entry(new.campaign_id, new.owner_id, v_piece ->> 'key');
      if v_book is not null then
        v_catalog := true;
        v_piece := v_piece - 'humanityDice' - 'humanityLost';
        v_loss := case when v_piece ->> 'grade' = 'medica' then 0
          else greatest(0, private.cp_int(v_book -> 'humanity', 0)) end;
        if tg_op = 'INSERT' then
          v_piece := v_piece || jsonb_build_object('humanityLost', v_loss);
          v_total := v_total + v_loss;
        elsif v_loss > 0 and coalesce(v_book ->> 'dice', '') <> '' then
          v_piece := v_piece || jsonb_build_object('humanityDice', v_book ->> 'dice');
        end if;
      elsif tg_op = 'INSERT' and v_piece ->> 'grade' is distinct from 'medica' then
        v_total := v_total + greatest(0, private.cp_int(v_piece -> 'humanityLost', 0));
      end if;
    end if;
    v_pieces := v_pieces || jsonb_build_array(v_piece);
  end loop;
  new.sheet := new.sheet || jsonb_build_object('cyberware', v_pieces);
  if tg_op = 'INSERT' and v_catalog then
    v_loss := private.cp_int(new.sheet #> '{stats,emp}', 5) * 10 - v_total;
    if v_loss < 0 then
      raise exception 'Cromo demais para começar. Retire algum implante.' using errcode = 'CVTRN';
    end if;
    new.sheet := new.sheet || jsonb_build_object('humanity', jsonb_build_object(
      'current', v_loss, 'permanentLoss', 0, 'log', '[]'::jsonb
    ));
  end if;
  return new;
end;
$$;
revoke all on function private.cp_prepare_chrome() from public;
create trigger characters_00_guard_secret
  before insert or update of sheet on public.characters
  for each row execute function private.cp_prepare_chrome();

-- Desfaz primeiro o registro ativo. Qualquer erro na ficha reverte a operação inteira.
do $$
declare
  v_sql text := pg_get_functiondef(
    'public.revert_body_transfer(uuid,integer,jsonb,integer,integer)'::regprocedure
  );
  v_marker text := $old$perform private.write_swapped_body(v_character.id, p_sheet, p_hp_current, p_hp_max);
  update public.body_transfers set reverted_at = now() where id = v_transfer.id;$old$;
begin
  if strpos(v_sql, v_marker) = 0 then
    raise exception 'Definição inesperada da reversão de corpo.';
  end if;
  execute replace(v_sql, v_marker, $part$
    update public.body_transfers set reverted_at = now() where id = v_transfer.id;
    p_sheet := p_sheet || jsonb_build_object(
      'vessel', coalesce(v_transfer.before_secrets -> 'vessel', v_transfer.before_sheet -> 'vessel')
    );
    perform private.write_swapped_body(v_character.id, p_sheet, p_hp_current, p_hp_max);$part$);
end;
$$;

-- Cada versão guarda os próprios segredos. A cópia pública continua sujeita ao RLS original.
create table public.character_snapshot_secrets (
  snapshot_id uuid primary key references public.character_snapshots(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object')
);
alter table public.character_snapshot_secrets enable row level security;
revoke all on public.character_snapshot_secrets from public, anon, authenticated;
grant select on public.character_snapshot_secrets to authenticated;
grant all on public.character_snapshot_secrets to service_role;

create policy "Só o mestre lê os segredos da versão"
  on public.character_snapshot_secrets for select to authenticated
  using (
    exists (
      select 1 from public.character_snapshots s
      where s.id = snapshot_id and private.can_read_character_secrets(s.character_id)
    )
  );

-- O gatilho depois da gravação já encontraria o segredo novo.
-- Antecipamos a cópia de Cyberpunk com os mesmos limites de tempo e quantidade.
create function private.cp_save_snapshot(p_old public.characters, p_secret jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if exists (
    select 1 from public.character_snapshots s
    where s.character_id = p_old.id and s.created_at > now() - interval '10 minutes'
  ) then
    return;
  end if;

  insert into public.character_snapshots (character_id, name, sheet, version, created_by)
  values (p_old.id, p_old.name, p_old.sheet, p_old.version, auth.uid())
  returning id into v_id;

  insert into public.character_snapshot_secrets (snapshot_id, data)
  values (v_id, p_secret);

  delete from public.character_snapshots s
  where s.character_id = p_old.id
    and s.id in (
      select recent.id from public.character_snapshots recent
      where recent.character_id = p_old.id
      order by recent.created_at desc, recent.id desc
      offset 30
    );
end;
$$;
revoke all on function private.cp_save_snapshot(public.characters, jsonb) from public;

-- Mantém o corpo projetado na parte secreta, inclusive quando a ficha é salva pelo jogador.
do $$
declare
  v_sql text := pg_get_functiondef('private.characters_split_humanity()'::regprocedure);
  v_marker text := 'if v_secret is distinct from v_before then';
  v_known text := $old$elsif v_known and not (v_gm and v_humanity -> 'full' = 'true'::jsonb) then$old$;
  v_mask text := 'new.sheet := private.cp_mask_sheet(new.sheet, v_secret, v_rev);';
begin
  if strpos(v_sql, v_marker) = 0 or strpos(v_sql, v_known) = 0
    or strpos(v_sql, v_mask) = 0
  then
    raise exception 'Definição inesperada da separação da Humanidade.';
  end if;

  -- Sem full, inclusive nas RPCs do mestre, conserva a perda real da peça.
  v_sql := replace(v_sql, v_known, $part$
    elsif v_known and not (
      v_gm and v_humanity -> 'full' is not distinct from 'true'::jsonb
    ) then$part$);

  v_sql := replace(v_sql, v_mask, $part$
    new.sheet := private.cp_mask_sheet(new.sheet, v_secret, v_rev);
    if tg_op = 'UPDATE' and new.sheet is distinct from old.sheet then
      perform private.cp_save_snapshot(old, v_before);
    end if;$part$);

  execute replace(v_sql, v_marker, $part$
    if jsonb_typeof(new.sheet -> 'vessel') = 'object' then
      v_secret := v_secret || jsonb_build_object('vessel', new.sheet -> 'vessel');
    end if;
    if v_secret is distinct from v_before then$part$);
end;
$$;

create function private.cp_public_sheet(p_sheet jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select (p_sheet - 'vessel') || case
    when jsonb_typeof(p_sheet -> 'cyberware') = 'array' then jsonb_build_object(
      'cyberware', coalesce((
        select jsonb_agg(
          case when jsonb_typeof(piece) = 'object' then
            (piece - 'humanityLost' - 'humanityDice' - 'costsHumanity')
            || jsonb_build_object('costsHumanity',
              case when piece ? 'humanityLost'
                then private.cp_int(piece -> 'humanityLost', 0) > 0
                else coalesce(piece -> 'costsHumanity' = 'true'::jsonb, false)
              end)
          else piece end order by i
        ) from jsonb_array_elements(p_sheet -> 'cyberware') with ordinality as items(piece, i)
      ), '[]'::jsonb)
    ) else '{}'::jsonb end;
$$;
revoke all on function private.cp_public_sheet(jsonb) from public;

alter function private.cp_mask_sheet(jsonb, jsonb, integer) rename to cp_mask_sheet_before_contacts;
create function private.cp_mask_sheet(p_sheet jsonb, p_secret jsonb, p_rev integer)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select private.cp_public_sheet(
    private.cp_mask_sheet_before_contacts(p_sheet, p_secret, p_rev)
  );
$$;
revoke all on function private.cp_mask_sheet(jsonb, jsonb, integer) from public;

-- Não tente reconstruir a Humanidade real a partir da dezena pública.
do $$
begin
  if exists (
    select 1 from public.characters c
    where c.system_id = 'cyberpunk-red'
      and not exists (
        select 1 from public.character_secrets s where s.character_id = c.id
      )
  ) then
    raise exception 'Há fichas de Cyberpunk RED sem os dados secretos. Confira antes de migrar.';
  end if;

  if exists (
    select 1
    from (
      select c.sheet from public.characters c where c.system_id = 'cyberpunk-red'
      union all
      select s.sheet from public.character_snapshots s
      join public.characters c on c.id = s.character_id
      where c.system_id = 'cyberpunk-red'
    ) old_sheet
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(old_sheet.sheet -> 'cyberware') = 'array'
        then old_sheet.sheet -> 'cyberware' else '[]'::jsonb end
    ) item(piece)
    where item.piece ? 'humanityDice'
      or private.cp_int(item.piece -> 'humanityLost', 0) not in (0, 1)
  ) then
    raise exception 'Há custos de cromo fora da projeção antiga. Confira antes de migrar.';
  end if;
end;
$$;

-- Recupera os números arquivados em dezembro e o corpo de cada versão, quando disponíveis.
insert into public.character_snapshot_secrets (snapshot_id, data)
select s.id,
  case when jsonb_typeof(b.humanity) = 'object' and b.humanity ? 'current'
    then b.humanity || jsonb_build_object('lost', b.lost)
    else '{}'::jsonb end
  || case when jsonb_typeof(s.sheet -> 'vessel') = 'object'
    then jsonb_build_object('vessel', s.sheet -> 'vessel')
    else '{}'::jsonb end
from public.character_snapshots s
join public.characters c on c.id = s.character_id
left join private.humanity_backup b on b.source = 'snapshot' and b.id = s.id
where c.system_id = 'cyberpunk-red'
  and (jsonb_typeof(s.sheet -> 'vessel') = 'object'
    or (jsonb_typeof(b.humanity) = 'object' and b.humanity ? 'current'));

-- Atualiza a projeção antiga sem recalcular os números secretos nem criar cópias novas.
update public.character_secrets s
set data = s.data || jsonb_build_object('vessel', c.sheet -> 'vessel')
from public.characters c
where c.id = s.character_id and c.system_id = 'cyberpunk-red'
  and jsonb_typeof(c.sheet -> 'vessel') = 'object';

alter table public.characters disable trigger user;
update public.characters c
set sheet = private.cp_public_sheet(c.sheet), version = c.version + 1
where c.system_id = 'cyberpunk-red'
  and c.sheet is distinct from private.cp_public_sheet(c.sheet);
alter table public.characters enable trigger user;

update public.character_snapshots s
set sheet = private.cp_public_sheet(s.sheet)
from public.characters c
where c.id = s.character_id and c.system_id = 'cyberpunk-red'
  and s.sheet is distinct from private.cp_public_sheet(s.sheet);

-- Permissões das novas operações com chave de API.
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
    if obj in ('cp_contacts', 'cp_desk', 'cp_book_rows') then return 'ler'; end if;
    if obj = 'cp_release_contact' then return 'biblioteca'; end if;
    if obj in ('cp_send_contact', 'cp_award_ip') then return 'personagens'; end if;$part$);
end;
$$;

do $$
declare
  f regprocedure;
begin
  foreach f in array array[
    'public.cp_contacts(uuid)'::regprocedure,
    'public.cp_desk(uuid,boolean)'::regprocedure,
    'public.cp_release_contact(uuid,uuid,boolean,text,boolean,uuid[],boolean)'::regprocedure,
    'public.cp_send_contact(uuid,uuid,uuid)'::regprocedure,
    'public.cp_award_ip(uuid,jsonb,text)'::regprocedure,
    'public.cp_book_rows(uuid[],text[])'::regprocedure
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end;
$$;
