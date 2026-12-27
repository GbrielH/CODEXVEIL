-- Humanidade atual acima da máxima (ex.: 12 de 8): a compra de implante tirava da atual só o que
-- saiu nos dados, enquanto a máxima caía 2 (ou 4) por peça. A função é a da migração
-- 20261222100000 com um limite a mais no fim; nada é regravado aqui, cada ficha se acerta na
-- próxima vez em que for salva.
-- E o jogador não mexe mais no número pelo formato antigo da ficha: somar ou tirar 1 por vez
-- revelava a Humanidade exata. No app antigo o implante novo continua entrando; a perda é rolada
-- aqui, do tamanho da que ele informou.
create or replace function private.characters_split_humanity()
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
  v_legacy boolean;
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
  v_legacy := coalesce(v_humanity -> 'masked', v_humanity -> 'full', 'false'::jsonb) <> 'true'::jsonb;

  if tg_op = 'UPDATE' then
    if v_gm and v_humanity -> 'full' = 'true'::jsonb then
      v_current := private.cp_int(v_humanity -> 'current', v_current);
      v_permanent := greatest(0, private.cp_int(v_humanity -> 'permanentLoss', v_permanent));
      if jsonb_typeof(v_humanity -> 'log') = 'array' then
        v_log := v_humanity -> 'log';
      end if;
    elsif v_gm and v_legacy then
      -- Mestre no app anterior: aplica a diferença do que ele mudou sobre a projeção que recebeu.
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
    -- Só dados de 6 lados, como no catálogo: com "1d1" a perda seria escolhida, não rolada.
    if not v_gm and v_dice !~ '^[1-9]\d?d6(/2)?$' then
      v_dice := '1d6';
    end if;
    v_known := tg_op = 'UPDATE' and v_dice is null and exists (
      select 1 from jsonb_array_elements(
        case when jsonb_typeof(old.sheet -> 'cyberware') = 'array'
          then old.sheet -> 'cyberware' else '[]'::jsonb end
      ) as previous (piece)
      where previous.piece ->> 'id' = v_piece ->> 'id'
        and previous.piece ->> 'key' is not distinct from v_piece ->> 'key'
        and coalesce(previous.piece ->> 'grade', 'comum') = coalesce(v_piece ->> 'grade', 'comum')
    );
    v_loss := private.cp_int(v_piece -> 'humanityLost', 0);
    if tg_op = 'UPDATE' and v_legacy and not v_gm and not v_known and v_dice is null and v_loss > 0 then
      v_dice := case when v_loss <= 6 then '1d6' when v_loss <= 12 then '2d6' else '4d6' end;
    end if;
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

  -- Cada implante baixa também o máximo (2, ou 4 no borgware): a atual nunca fica acima dele.
  -- Ficha parcial, sem os atributos, não diz a Empatia: o limite espera a próxima gravação inteira.
  if tg_op = 'INSERT' or jsonb_typeof(new.sheet #> '{stats,emp}') = 'number' then
    v_current := least(v_current, private.cp_humanity_max(new.sheet, v_permanent, v_lost));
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

revoke all on function private.characters_split_humanity() from public;
