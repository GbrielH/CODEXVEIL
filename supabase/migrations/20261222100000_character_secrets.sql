-- =============================================================================
-- Humanidade do Cyberpunk RED fora dos dados que o jogador recebe (21/12/2026, item 0.1).
--
-- Antes, o número não aparecia na tela, mas ia no JSON da ficha (`characters.sheet`). Agora o valor
-- exato, a perda permanente, o registro do mestre e o custo de cada implante ficam em
-- `character_secrets`, que só o mestre lê. A coluna guarda uma projeção: a dezena (a EMP que o
-- jogador já vê), a faixa da frase "como você se sente" e só o sinal de quais peças custam.
--
-- Escrita, no gatilho `characters_00_humanity`:
--   * mestre com a ficha completa (`humanity.full`): os números que ele mandou valem;
--   * jogador (`humanity.masked`): só pede. O dado do implante (`cyberware[].humanityDice`) e a
--     terapia (`humanity.therapy`) são rolados aqui, em segredo;
--   * app de versão anterior (sem as marcas): vale a diferença em relação à projeção que ele leu.
-- =============================================================================

create table public.character_secrets (
  character_id uuid primary key
    references public.characters (id) on delete cascade deferrable initially deferred,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);
comment on table public.character_secrets is
  'Números que só o mestre lê (Humanidade do Cyberpunk RED). Escrito só pelo gatilho da ficha.';

alter table public.character_secrets enable row level security;
revoke all on table public.character_secrets from anon, authenticated;
grant select on table public.character_secrets to authenticated;
grant all on table public.character_secrets to service_role;

-- Mestre da campanha em que o personagem joga, ou mestre dono do NPC guardado na campanha.
create function private.can_read_character_secrets(p_character_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.characters c
    where c.id = p_character_id
      and (
        (c.campaign_id is not null and private.is_campaign_gm(c.campaign_id))
        or (
          c.campaign_id is null
          and c.npc_campaign_id is not null
          and c.owner_id = (select auth.uid())
          and private.is_campaign_gm(c.npc_campaign_id)
        )
      )
  );
$$;
revoke all on function private.can_read_character_secrets(uuid) from public;
grant execute on function private.can_read_character_secrets(uuid) to authenticated, service_role;

create policy "Só o mestre lê os números escondidos da ficha"
  on public.character_secrets for select to authenticated
  using (private.can_read_character_secrets(character_id));

-- -----------------------------------------------------------------------------
-- Contas (as mesmas de `@codexveil/rpg-systems`, conferidas em teste)
-- -----------------------------------------------------------------------------
create function private.cp_int(p_value jsonb, p_default integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(p_value) = 'number' then trunc((p_value #>> '{}')::numeric)::integer
    else p_default end;
$$;

create function private.cp_humanity_band(p_emp integer, p_current integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  with base as (
    select greatest(1, p_emp * 10) as start
  ), path as (
    select start, least(20, start / 2) as grace from base
  ), strain as (
    select least(1, greatest(0, start - p_current - grace)::numeric
      / greatest(1, start - grace)) as value
    from path
  )
  select case
    when value <= 0 then 0
    when value >= 0.95 then 5
    when value >= 0.85 then 4
    when value >= 0.7 then 3
    when value >= 0.5 then 2
    else 1
  end
  from strain;
$$;

-- Máximo de agora: EMP × 10, menos 2 por peça com perda (borgware, 4) e a perda permanente.
create function private.cp_humanity_max(p_sheet jsonb, p_permanent integer, p_lost jsonb)
returns integer
language sql
immutable
set search_path = ''
as $$
  select greatest(0, private.cp_int(p_sheet #> '{stats,emp}', 5) * 10 - p_permanent - coalesce((
    select sum(case when piece ->> 'group' = 'borgware' then 4 else 2 end)
    from jsonb_array_elements(
      case when jsonb_typeof(p_sheet -> 'cyberware') = 'array'
        then p_sheet -> 'cyberware' else '[]'::jsonb end
    ) as items (piece)
    where p_lost ? (piece ->> 'id')
  ), 0)::integer);
$$;

-- Ficha sem os números: o que fica em `characters.sheet`. `healable` diz só se a terapia ainda
-- tem o que devolver (a tela já dizia isso ao jogador, para ele não pagar à toa).
create function private.cp_mask_sheet(p_sheet jsonb, p_secret jsonb, p_rev integer)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select p_sheet
    || jsonb_build_object(
      'humanity', jsonb_build_object(
        'current', case
          when private.cp_int(p_secret -> 'current', 0) < 0 then -1
          else private.cp_int(p_secret -> 'current', 0) / 10 * 10
        end,
        'permanentLoss', 0,
        'log', '[]'::jsonb,
        'band', private.cp_humanity_band(
          private.cp_int(p_sheet #> '{stats,emp}', 5),
          private.cp_int(p_secret -> 'current', 0)
        ),
        'healable', private.cp_int(p_secret -> 'current', 0) < private.cp_humanity_max(
          p_sheet, private.cp_int(p_secret -> 'permanentLoss', 0), coalesce(p_secret -> 'lost', '{}'::jsonb)
        ),
        'masked', true,
        'rev', p_rev
      )
    )
    || case when jsonb_typeof(p_sheet -> 'cyberware') = 'array' then jsonb_build_object(
      'cyberware', coalesce((
        select jsonb_agg(
          case when jsonb_typeof(piece) = 'object' then
            (piece - 'humanityDice') || jsonb_build_object(
              'humanityLost',
              case when private.cp_int(p_secret -> 'lost' -> (piece ->> 'id'), 0) > 0
                then 1 else 0 end
            )
          else piece end
          order by position
        )
        from jsonb_array_elements(p_sheet -> 'cyberware') with ordinality as items (piece, position)
      ), '[]'::jsonb)
    ) else '{}'::jsonb end;
$$;

-- Os números de uma ficha completa (de antes desta migração, ou enviada na criação).
create function private.cp_secret_from_sheet(p_sheet jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'current', private.cp_int(p_sheet #> '{humanity,current}', 50),
    'permanentLoss', greatest(0, private.cp_int(p_sheet #> '{humanity,permanentLoss}', 0)),
    'log', case when jsonb_typeof(p_sheet #> '{humanity,log}') = 'array'
      then p_sheet #> '{humanity,log}' else '[]'::jsonb end,
    'lost', coalesce((
      select jsonb_object_agg(piece ->> 'id', private.cp_int(piece -> 'humanityLost', 0))
      from jsonb_array_elements(
        case when jsonb_typeof(p_sheet -> 'cyberware') = 'array'
          then p_sheet -> 'cyberware' else '[]'::jsonb end
      ) as items (piece)
      where piece ->> 'id' is not null and private.cp_int(piece -> 'humanityLost', 0) > 0
    ), '{}'::jsonb)
  );
$$;

create function private.roll_dice(p_expression text)
returns integer
language sql
volatile
set search_path = ''
as $$
  select sum(floor(random() * sides + 1))::integer
  from (
    select least(20, (regexp_match(p_expression, '^(\d{1,2})d'))[1]::integer) as amount,
      least(100, (regexp_match(p_expression, 'd(\d{1,3})'))[1]::integer) as sides
  ) as parsed, generate_series(1, amount);
$$;

-- -----------------------------------------------------------------------------
-- Gatilho: separa os números em toda gravação de ficha
-- -----------------------------------------------------------------------------
create function private.characters_split_humanity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret jsonb;
  v_before jsonb;
  v_humanity jsonb;
  v_old jsonb;
  v_lost jsonb := '{}'::jsonb;
  v_current integer;
  v_permanent integer;
  v_log jsonb;
  v_rolls jsonb := '{}'::jsonb;
  v_piece jsonb;
  v_known boolean;
  v_dice text;
  v_loss integer;
  v_max integer;
  v_rev integer := 0;
  v_gm boolean;
  v_therapy text;
begin
  if new.system_id <> 'cyberpunk-red' then
    return new;
  end if;
  if jsonb_typeof(new.sheet -> 'humanity') is distinct from 'object' then
    -- Sem o campo (ficha parcial): na criação vale EMP × 10; depois, o que já estava guardado.
    new.sheet := new.sheet || jsonb_build_object('humanity', case when tg_op = 'INSERT'
      then jsonb_build_object('current', private.cp_int(new.sheet #> '{stats,emp}', 5) * 10)
      else jsonb_build_object('masked', true) end);
  end if;
  v_humanity := new.sheet -> 'humanity';

  if tg_op = 'INSERT' then
    v_secret := private.cp_secret_from_sheet(new.sheet);
    v_before := null;
  else
    select s.data into v_secret from public.character_secrets s
    where s.character_id = new.id for update;
    v_secret := coalesce(v_secret, private.cp_secret_from_sheet(old.sheet));
    v_before := v_secret;
    v_old := coalesce(old.sheet -> 'humanity', '{}'::jsonb);
    v_rev := private.cp_int(v_old -> 'rev', 0);
  end if;

  v_current := private.cp_int(v_secret -> 'current', 0);
  v_permanent := private.cp_int(v_secret -> 'permanentLoss', 0);
  v_log := coalesce(v_secret -> 'log', '[]'::jsonb);
  v_gm := (new.campaign_id is not null and private.is_campaign_gm(new.campaign_id))
    or (new.campaign_id is null and new.npc_campaign_id is not null
      and new.owner_id = auth.uid() and private.is_campaign_gm(new.npc_campaign_id));

  if tg_op = 'UPDATE' then
    if v_gm and v_humanity -> 'full' = 'true'::jsonb then
      v_current := private.cp_int(v_humanity -> 'current', v_current);
      v_permanent := greatest(0, private.cp_int(v_humanity -> 'permanentLoss', v_permanent));
      if jsonb_typeof(v_humanity -> 'log') = 'array' then
        v_log := v_humanity -> 'log';
      end if;
    elsif coalesce(v_humanity -> 'masked', v_humanity -> 'full', 'false'::jsonb) <> 'true'::jsonb then
      -- App anterior: aplica a diferença do que ele mudou sobre a projeção que recebeu.
      v_current := v_current + private.cp_int(v_humanity -> 'current', 0)
        - private.cp_int(v_old -> 'current', 0);
      v_permanent := greatest(0, v_permanent
        + private.cp_int(v_humanity -> 'permanentLoss', 0)
        - private.cp_int(v_old -> 'permanentLoss', 0));
      if jsonb_typeof(v_humanity -> 'log') = 'array' then
        v_log := (v_humanity -> 'log') || v_log;
      end if;
    end if;
  end if;

  -- Custo de cada implante: mantém o guardado, aceita o do mestre e rola o que o jogador comprou.
  for v_piece in
    select piece from jsonb_array_elements(
      case when jsonb_typeof(new.sheet -> 'cyberware') = 'array'
        then new.sheet -> 'cyberware' else '[]'::jsonb end
    ) as items (piece)
    where jsonb_typeof(piece) = 'object' and piece ->> 'id' is not null
  loop
    v_dice := v_piece ->> 'humanityDice';
    v_known := tg_op = 'UPDATE' and v_dice is null and exists (
      select 1 from jsonb_array_elements(
        case when jsonb_typeof(old.sheet -> 'cyberware') = 'array'
          then old.sheet -> 'cyberware' else '[]'::jsonb end
      ) as previous (piece)
      where previous.piece ->> 'id' = v_piece ->> 'id'
        and previous.piece ->> 'key' is not distinct from v_piece ->> 'key'
        and coalesce(previous.piece ->> 'grade', 'comum') = coalesce(v_piece ->> 'grade', 'comum')
    );
    if v_piece ->> 'grade' = 'medica' then
      v_loss := 0;
    elsif v_dice ~ '^\d{1,2}d\d{1,2}(/2)?$' then
      -- Um par da mesma compra usa uma rolagem só, aplicada a cada peça.
      if not v_rolls ? (v_piece ->> 'key') then
        v_loss := private.roll_dice(v_dice);
        if v_dice like '%/2' then
          v_loss := ceil(v_loss / 2.0)::integer;
        end if;
        v_rolls := v_rolls || jsonb_build_object(v_piece ->> 'key', v_loss);
      end if;
      v_loss := (v_rolls ->> (v_piece ->> 'key'))::integer;
      v_current := v_current - v_loss;
      v_log := jsonb_build_array(jsonb_build_object(
        'at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
        'text', left('Implante ' || coalesce(v_piece ->> 'name', '') || ': −' || v_loss
          || ' (' || v_dice || ')', 300)
      )) || v_log;
    elsif v_known and not (v_gm and v_humanity -> 'full' = 'true'::jsonb) then
      v_loss := private.cp_int(v_secret -> 'lost' -> (v_piece ->> 'id'), 0);
    else
      v_loss := greatest(0, private.cp_int(v_piece -> 'humanityLost', 0));
    end if;
    if v_loss > 0 then
      v_lost := v_lost || jsonb_build_object(v_piece ->> 'id', v_loss);
    end if;
  end loop;

  -- Terapia pedida pelo jogador (p. 230): 2d6 na padrão, 4d6 na extrema, até o máximo de agora.
  v_therapy := v_humanity ->> 'therapy';
  if tg_op = 'UPDATE' and v_therapy in ('padrao', 'extrema') then
    v_max := private.cp_humanity_max(new.sheet, v_permanent, v_lost);
    v_loss := private.roll_dice(case when v_therapy = 'extrema' then '4d6' else '2d6' end);
    v_loss := greatest(v_current, least(v_max, v_current + v_loss)) - v_current;
    v_current := v_current + v_loss;
    v_log := jsonb_build_array(jsonb_build_object(
      'at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'text', 'Terapia ' || case when v_therapy = 'extrema' then 'extrema' else 'padrão' end
        || ': +' || v_loss
    )) || v_log;
  end if;

  v_secret := jsonb_build_object(
    'current', greatest(-200, least(200, v_current)),
    'permanentLoss', least(100, v_permanent),
    'log', coalesce((
      select jsonb_agg(entry order by position)
      from jsonb_array_elements(v_log) with ordinality as entries (entry, position)
      where position <= 40
    ), '[]'::jsonb),
    'lost', v_lost
  );
  if v_secret is distinct from v_before then
    insert into public.character_secrets (character_id, data) values (new.id, v_secret)
    on conflict (character_id) do update set data = excluded.data, updated_at = now();
    -- A versão da ficha anda mesmo quando só o número escondido mudou.
    if tg_op = 'UPDATE' then
      v_rev := v_rev + 1;
    end if;
  end if;
  new.sheet := private.cp_mask_sheet(new.sheet, v_secret, v_rev);
  return new;
end;
$$;

revoke all on function private.cp_int(jsonb, integer) from public;
revoke all on function private.cp_humanity_band(integer, integer) from public;
revoke all on function private.cp_humanity_max(jsonb, integer, jsonb) from public;
revoke all on function private.cp_mask_sheet(jsonb, jsonb, integer) from public;
revoke all on function private.cp_secret_from_sheet(jsonb) from public;
revoke all on function private.roll_dice(text) from public;
revoke all on function private.characters_split_humanity() from public;

-- O nome começa por "00" para rodar antes do gatilho que sobe a versão.
create trigger characters_00_humanity
  before insert or update of sheet on public.characters
  for each row execute function private.characters_split_humanity();

-- -----------------------------------------------------------------------------
-- Conversão das fichas existentes
-- -----------------------------------------------------------------------------
-- Cópia do que saiu das fichas e das cópias automáticas, para conferência (sem acesso pela API).
create table private.humanity_backup (
  source text not null check (source in ('character', 'snapshot')),
  id uuid not null,
  humanity jsonb,
  lost jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (source, id)
);
revoke all on table private.humanity_backup from public, anon, authenticated;

insert into private.humanity_backup (source, id, humanity, lost)
select 'character', c.id, c.sheet -> 'humanity', private.cp_secret_from_sheet(c.sheet) -> 'lost'
from public.characters c where c.system_id = 'cyberpunk-red';
insert into private.humanity_backup (source, id, humanity, lost)
select 'snapshot', s.id, s.sheet -> 'humanity', private.cp_secret_from_sheet(s.sheet) -> 'lost'
from public.character_snapshots s
join public.characters c on c.id = s.character_id
where c.system_id = 'cyberpunk-red';

insert into public.character_secrets (character_id, data)
select c.id, private.cp_secret_from_sheet(c.sheet)
from public.characters c where c.system_id = 'cyberpunk-red';

alter table public.characters disable trigger user;
update public.characters c
set sheet = private.cp_mask_sheet(c.sheet, s.data, 1), version = c.version + 1
from public.character_secrets s
where s.character_id = c.id;
alter table public.characters enable trigger user;

update public.character_snapshots s
set sheet = private.cp_mask_sheet(s.sheet, private.cp_secret_from_sheet(s.sheet), 0)
from public.characters c
where c.id = s.character_id and c.system_id = 'cyberpunk-red';

-- Confere que nenhum número se perdeu nem ficou na coluna; se algo não bater, nada é aplicado.
do $$
begin
  if exists (
    select 1
    from private.humanity_backup b
    join public.character_secrets s on s.character_id = b.id
    where b.source = 'character'
      and (s.data -> 'lost' is distinct from b.lost
        or (b.humanity ? 'current' and s.data -> 'current' is distinct from b.humanity -> 'current'))
  ) or exists (
    select 1 from public.characters c
    where c.system_id = 'cyberpunk-red'
      and (c.sheet #> '{humanity,masked}' is distinct from 'true'::jsonb
        or not exists (select 1 from public.character_secrets s where s.character_id = c.id))
  ) then
    raise exception 'A conversão da Humanidade não conferiu.';
  end if;
end;
$$;
