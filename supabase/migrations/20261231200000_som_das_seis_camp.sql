-- Estado inicial também conferido pelo teste contra o pacote de regras.
create function private.sds_initial_camp()
returns jsonb
language sql
immutable
set search_path = ''
as $$
  with lists(area, materials) as (
    values
      ('mapas', '[]'::jsonb),
      ('deposito', '[
        ["Tábuas"],["Pregos"],["Cadeado"],["Dobradiças"],["Lona"],["Corda"],
        ["Ferramentas"],["Barris"],["Caixas"],["Carro de mão"]
      ]'::jsonb),
      ('curral', '[
        ["Mourões",6],["Tábuas",8],["Corda",2],["Pregos"],["Cocho"],["Balde"],
        ["Martelo"],["Dobradiças"]
      ]'::jsonb),
      ('cozinha', '[
        ["Caldeirão",1,"falta o caldeirão que alimenta o bando inteiro"],
        ["Grelha"],["Lenha seca"],["Mantimentos (feijão, arroz, café e sal)"],
        ["Mesa"],["Pratos e canecas"]
      ]'::jsonb),
      ('oficina', '[
        ["Martelo"],["Bigorna"],["Carvão"],["Fole"],["Ferraduras"],["Ferramentas"],
        ["Bancada"]
      ]'::jsonb),
      ('enfermaria', '[]'::jsonb),
      ('dormitorio', '[
        ["Lona"],["Redes"],["Cobertores"],["Mourões"],["Corda"],
        ["Colchões de palha"],["Lampião"]
      ]'::jsonb),
      ('horta', '[
        ["Cercadinho"],["Enxada"],["Regador"],["Terra boa"],["Mudas"],
        ["Semente misteriosa",1,"falta a semente que nasce mesmo na seca"]
      ]'::jsonb),
      ('cerca', '[
        ["Postes"],["Arame"],["Portão"],["Pregos"],["Martelo"],["Corda"],
        ["Linha de medição"],["Carrinho de mão"]
      ]'::jsonb),
      ('vigia', '[]'::jsonb),
      ('poco', '[
        ["Pedras"],["Corda"],["Balde"],["Manivela"],["Tampa de madeira"],
        ["Peça misteriosa",1,"falta a peça que puxa água limpa sem cansar o braço"]
      ]'::jsonb),
      ('capela', '[]'::jsonb)
  )
  select jsonb_object_agg(area, jsonb_build_object(
    'text', '',
    'done', false,
    'version', 0,
    'edition', 0,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', item ->> 0,
        'need', coalesce((item ->> 1)::integer, 1),
        'have', 0,
        'hint', coalesce(item ->> 2, '')
      ) order by position)
      from jsonb_array_elements(materials) with ordinality as m(item, position)
    ), '[]'::jsonb)
  ))
  from lists;
$$;

revoke all on function private.sds_initial_camp() from public, anon, authenticated;

create table public.sds_camps (
  campaign_id uuid primary key references public.campaigns(id) on delete cascade,
  players_enabled boolean not null default true,
  areas jsonb not null default private.sds_initial_camp(),
  history jsonb not null default '[]'::jsonb,
  constraint sds_camps_areas_size check (
    jsonb_typeof(areas) = 'object' and octet_length(areas::text) <= 500000
  ),
  constraint sds_camps_history_size check (
    jsonb_typeof(history) = 'array' and jsonb_array_length(history) <= 12
    and octet_length(history::text) <= 32000
  )
);

alter table public.sds_camps enable row level security;
revoke all on table public.sds_camps from public, anon, authenticated;
grant select on table public.sds_camps to authenticated;

create policy "Participantes leem o acampamento do Som das Seis"
  on public.sds_camps for select to authenticated
  using (
    private.is_campaign_member(campaign_id)
    and exists (
      select 1 from public.campaigns c
      where c.id = sds_camps.campaign_id and c.system_id = 'som-das-seis'
    )
  );

-- Uma ação por chamada. A linha é bloqueada antes de ler ou alterar o progresso.
create function public.sds_change_camp(p_campaign_id uuid, p_action jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_gm boolean;
  v_camp public.sds_camps%rowtype;
  v_action text := p_action ->> 'action';
  v_id text := p_action ->> 'area';
  v_area jsonb;
  v_items jsonb;
  v_item jsonb;
  v_index integer;
  v_have integer;
  v_need integer;
  v_delta integer;
  v_name text;
  v_detail text;
  v_event jsonb;
begin
  -- Impede que a campanha seja encerrada ou o participante removido durante a ação.
  perform 1
  from public.campaigns c
  join public.campaign_members m on m.campaign_id = c.id
  where c.id = p_campaign_id and c.system_id = 'som-das-seis' and c.status = 'active'
    and m.user_id = v_uid
  for share of c, m;
  if not found then
    raise exception 'Acampamento indisponível.' using errcode = '42501';
  end if;

  if jsonb_typeof(p_action) is distinct from 'object'
      or octet_length(p_action::text) > 40000
      or v_action is null
      or v_action not in ('access', 'mark', 'edit', 'finish', 'undo') then
    raise exception 'Ação inválida.' using errcode = '22023';
  end if;

  insert into public.sds_camps (campaign_id) values (p_campaign_id)
    on conflict (campaign_id) do nothing;

  select * into strict v_camp from public.sds_camps
    where campaign_id = p_campaign_id for update;

  -- Reconfere a participação depois de esperar outra gravação.
  if not private.can_participate(p_campaign_id)
      or not exists (
        select 1 from public.campaigns
        where id = p_campaign_id and system_id = 'som-das-seis' and status = 'active'
      ) then
    raise exception 'Acampamento indisponível.' using errcode = '42501';
  end if;

  v_gm := private.can_manage_campaign(p_campaign_id);
  if not v_gm and (
    not v_camp.players_enabled or v_action not in ('mark', 'finish')
  ) then
    raise exception 'Só o mestre pode fazer isso.' using errcode = '42501';
  end if;

  if v_action = 'access' then
    if jsonb_typeof(p_action -> 'enabled') is distinct from 'boolean'
        or p_action - array['action', 'enabled'] <> '{}'::jsonb then
      raise exception 'Permissão inválida.' using errcode = '22023';
    end if;
    v_camp.players_enabled := (p_action ->> 'enabled')::boolean;
    v_detail := case when v_camp.players_enabled
      then 'Liberou as reformas para os jogadores'
      else 'Restringiu as reformas ao mestre' end;
    v_id := null;
  else
    if v_id is null or not (v_camp.areas ? v_id) then
      raise exception 'Área inválida.' using errcode = '22023';
    end if;
    v_area := v_camp.areas -> v_id;
    v_items := v_area -> 'items';

    if v_action = 'mark' then
      -- A edição identifica a lista. Dois ajustes de quantidade podem usar a mesma edição.
      if p_action -> 'edition' is distinct from v_area -> 'edition'
          or (v_area ->> 'done')::boolean then
        raise exception 'A área mudou. Atualize a tela.' using errcode = '40001';
      end if;
      if p_action - array['action', 'area', 'edition', 'index', 'delta'] <> '{}'::jsonb
          or jsonb_typeof(p_action -> 'index') is distinct from 'number'
          or (p_action ->> 'index') !~ '^(0|[1-9][0-9]?)$'
          or jsonb_typeof(p_action -> 'delta') is distinct from 'number'
          or (p_action ->> 'delta') not in ('-1', '1') then
        raise exception 'Ajuste inválido.' using errcode = '22023';
      end if;
      v_index := (p_action ->> 'index')::integer;
      v_delta := (p_action ->> 'delta')::integer;
      v_item := v_items -> v_index;
      if v_item is null then
        raise exception 'Material inválido.' using errcode = '22023';
      end if;
      v_have := (v_item ->> 'have')::integer + v_delta;
      v_need := (v_item ->> 'need')::integer;
      if v_have < 0 or v_have > v_need then
        raise exception 'A quantidade já mudou.' using errcode = '40001';
      end if;
      v_area := jsonb_set(v_area, array['items', v_index::text, 'have'], to_jsonb(v_have));
      v_detail := (v_item ->> 'name') || ' · ' || v_have || ' / ' || v_need;
    else
      -- Uma edição ou conclusão nunca sobrescreve uma alteração mais recente.
      if p_action -> 'version' is distinct from v_area -> 'version' then
        raise exception 'A área mudou. Atualize a tela.' using errcode = '40001';
      end if;

      if v_action = 'edit' then
        if p_action - array['action', 'area', 'version', 'text', 'items'] <> '{}'::jsonb
            or jsonb_typeof(p_action -> 'text') is distinct from 'string'
            or char_length(p_action ->> 'text') > 1200
            or jsonb_typeof(p_action -> 'items') is distinct from 'array' then
          raise exception 'Texto ou materiais inválidos.' using errcode = '22023';
        end if;
        v_items := p_action -> 'items';
        if jsonb_array_length(v_items) > 24 then
          raise exception 'Use até 24 materiais.' using errcode = '22023';
        end if;
        for v_item in select value from jsonb_array_elements(v_items) loop
          if jsonb_typeof(v_item) is distinct from 'object'
              or v_item - array['name', 'hint', 'need', 'have'] <> '{}'::jsonb
              or jsonb_typeof(v_item -> 'name') is distinct from 'string'
              or char_length(v_item ->> 'name') > 80
              or (v_item ->> 'name') !~ '[^[:space:]]'
              or jsonb_typeof(v_item -> 'hint') is distinct from 'string'
              or char_length(v_item ->> 'hint') > 180
              or jsonb_typeof(v_item -> 'need') is distinct from 'number'
              or jsonb_typeof(v_item -> 'have') is distinct from 'number'
              or (v_item ->> 'need') !~ '^[1-9][0-9]{0,2}$'
              or (v_item ->> 'have') !~ '^(0|[1-9][0-9]{0,2})$' then
            raise exception 'Material inválido.' using errcode = '22023';
          end if;
          if (v_item ->> 'have')::integer > (v_item ->> 'need')::integer then
            raise exception 'Quantidade inválida.' using errcode = '22023';
          end if;
        end loop;
        v_area := v_area || jsonb_build_object(
          'text', p_action ->> 'text', 'items', v_items
        );
        v_detail := 'Editou a ficha da reforma';
      else
        if p_action - array['action', 'area', 'version'] <> '{}'::jsonb then
          raise exception 'Ação inválida.' using errcode = '22023';
        end if;
        if (v_area ->> 'done')::boolean = (v_action = 'finish') then
          raise exception 'A reforma já mudou.' using errcode = '40001';
        end if;
        v_area := v_area || jsonb_build_object('done', v_action = 'finish');
        v_detail := case when v_action = 'finish'
          then 'Fez a reforma' else 'Desfez a reforma' end;
      end if;

      if (v_area ->> 'done')::boolean and (
        jsonb_array_length(v_items) = 0 or exists (
          select 1 from jsonb_array_elements(v_items) as i(item)
          where (item ->> 'have')::integer < (item ->> 'need')::integer
        )
      ) then
        raise exception 'Ainda faltam materiais.' using errcode = '22023';
      end if;
      v_area := v_area || jsonb_build_object('edition', (v_area ->> 'edition')::bigint + 1);
    end if;

    v_area := v_area || jsonb_build_object('version', (v_area ->> 'version')::bigint + 1);
    v_camp.areas := jsonb_set(v_camp.areas, array[v_id], v_area);
  end if;

  select left(display_name, 100) into v_name from public.profiles where id = v_uid;
  v_event := jsonb_build_object(
    'userId', v_uid,
    'name', coalesce(v_name, 'Participante'),
    'at', clock_timestamp(),
    'area', v_id,
    'detail', v_detail
  );

  update public.sds_camps set
    players_enabled = v_camp.players_enabled,
    areas = v_camp.areas,
    history = (jsonb_build_array(v_event) || v_camp.history) - 12
  where campaign_id = p_campaign_id;
end;
$$;

revoke all on function public.sds_change_camp(uuid, jsonb) from public, anon;
grant execute on function public.sds_change_camp(uuid, jsonb) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.sds_camps;
  end if;
end;
$$;
