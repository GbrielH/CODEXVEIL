-- =============================================================================
-- Cyberpunk RED (28/12/2026): sistemas NET da Biblioteca, Humanidade máxima manual e edinhos com
-- histórico. O site e o app anteriores continuam funcionando com esta migração já aplicada:
--   * não leem nem escrevem `cp_net_systems`;
--   * gravam a ficha sem `maxOverride`: a máxima manual guardada fica como está;
--   * mudam o dinheiro sem descrição: o histórico ganha uma linha dizendo isso.
-- =============================================================================

-- --- 1. Sistemas (arquiteturas NET) ------------------------------------------------------------
create table public.cp_net_systems (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80 and private.is_single_line(name)),
  -- Andares, ramos e o que há em cada um: `netSystemSchema` de @codexveil/rpg-systems.
  data jsonb not null default '{}'::jsonb
    check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 200000),
  version integer not null default 1,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.cp_net_systems is
  'Sistemas (arquiteturas NET) do Cyberpunk RED na Biblioteca. Só o mestre lê; não vai ao Realtime.';
create index cp_net_systems_campaign_idx on public.cp_net_systems (campaign_id, name);
create index cp_net_systems_created_by_idx on public.cp_net_systems (created_by);

create function private.cp_net_systems_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.campaigns c
      where c.id = new.campaign_id and c.system_id = 'cyberpunk-red')
    then
      raise exception 'Sistemas são só para campanhas de Cyberpunk RED.' using errcode = '22023';
    end if;
    new.version := 1;
    return new;
  end if;
  new.id := old.id;
  new.campaign_id := old.campaign_id;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.cp_net_systems_before_write() from public;
create trigger cp_net_systems_before_write
  before insert or update on public.cp_net_systems
  for each row execute function private.cp_net_systems_before_write();

alter table public.cp_net_systems enable row level security;
create policy "Sistemas: só o mestre lê"
  on public.cp_net_systems for select to authenticated
  using (private.is_campaign_gm(campaign_id));
create policy "Sistemas: só o mestre cria"
  on public.cp_net_systems for insert to authenticated
  with check (private.can_manage_campaign(campaign_id));
create policy "Sistemas: só o mestre altera"
  on public.cp_net_systems for update to authenticated
  using (private.can_manage_campaign(campaign_id))
  with check (private.can_manage_campaign(campaign_id));
create policy "Sistemas: só o mestre apaga"
  on public.cp_net_systems for delete to authenticated
  using (private.can_manage_campaign(campaign_id));
revoke all on table public.cp_net_systems from anon, authenticated;
grant select, delete on table public.cp_net_systems to authenticated;
grant insert (campaign_id, name, data), update (name, data)
  on table public.cp_net_systems to authenticated;
grant all on table public.cp_net_systems to service_role;

-- --- 2. Humanidade máxima manual ----------------------------------------------------------------
-- Fica em `character_secrets.data.maxOverride`, que só o mestre lê. Sem ela, vale a conta do livro.
create function private.cp_humanity_cap(
  p_sheet jsonb, p_permanent integer, p_lost jsonb, p_override jsonb
)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(p_override) = 'number' then private.cp_int(p_override, 0)
    else private.cp_humanity_max(p_sheet, p_permanent, p_lost) end;
$$;
revoke all on function private.cp_humanity_cap(jsonb, integer, jsonb, jsonb) from public;

create or replace function private.cp_mask_sheet(p_sheet jsonb, p_secret jsonb, p_rev integer)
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
        'healable', private.cp_int(p_secret -> 'current', 0) < private.cp_humanity_cap(
          p_sheet, private.cp_int(p_secret -> 'permanentLoss', 0),
          coalesce(p_secret -> 'lost', '{}'::jsonb), p_secret -> 'maxOverride'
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

-- Igual à versão de 20261229050000, mais a máxima manual.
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
  v_override jsonb;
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
  v_override := case when jsonb_typeof(v_secret -> 'maxOverride') = 'number'
    then v_secret -> 'maxOverride' end;
  v_log := coalesce(v_secret -> 'log', '[]'::jsonb);
  v_gm := (new.campaign_id is not null and private.is_campaign_gm(new.campaign_id))
    or (new.campaign_id is null and new.npc_campaign_id is not null
      and new.owner_id = auth.uid() and private.is_campaign_gm(new.npc_campaign_id));
  v_legacy := coalesce(v_humanity -> 'masked', v_humanity -> 'full', 'false'::jsonb) <> 'true'::jsonb;

  -- Máxima manual: só o mestre escreve. Sem o campo (site ou app anterior), fica a que estava.
  if v_gm and (tg_op = 'INSERT' or v_humanity -> 'full' = 'true'::jsonb) and v_humanity ? 'maxOverride' then
    v_override := case when jsonb_typeof(v_humanity -> 'maxOverride') = 'number'
      then to_jsonb(least(200, greatest(0, private.cp_int(v_humanity -> 'maxOverride', 0)))) end;
  end if;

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
    v_max := private.cp_humanity_cap(new.sheet, v_permanent, v_lost, v_override);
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
    v_current := least(v_current, private.cp_humanity_cap(new.sheet, v_permanent, v_lost, v_override));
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
  ) || case when v_override is null then '{}'::jsonb
    else jsonb_build_object('maxOverride', v_override) end;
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

-- --- 3. Edinhos ----------------------------------------------------------------------------------
-- O saldo continua em `characters.sheet.money`. Toda mudança dele ganha uma linha no histórico, na
-- mesma transação; a descrição vem em `sheet.moneyNote`, que sai da ficha aqui.
alter table public.character_money_log
  add column by_gm boolean not null default false,
  drop constraint character_money_log_amount_check,
  add constraint character_money_log_amount_check check (amount <> 0 and abs(amount) <= 2000000000);
comment on column public.character_money_log.by_gm is
  'Quem mexeu foi o mestre, na ficha de um jogador.';

create function private.characters_log_money()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note jsonb := new.sheet -> 'moneyNote';
  v_before numeric;
  v_after numeric;
  v_text text;
begin
  if new.system_id <> 'cyberpunk-red' then
    return new;
  end if;
  new.sheet := new.sheet - 'moneyNote';
  if tg_op = 'INSERT' or jsonb_typeof(new.sheet -> 'money') is distinct from 'number' then
    return new;
  end if;
  v_after := trunc((new.sheet ->> 'money')::numeric);
  v_before := case when jsonb_typeof(old.sheet -> 'money') = 'number'
    then trunc((old.sheet ->> 'money')::numeric) else 0 end;
  -- Fora do que a ficha aceita (-10 milhões a 1 bilhão): a leitura já recusa, não há o que registrar.
  if v_after = v_before or abs(v_after) > 1000000000 or abs(v_before) > 1000000000 then
    return new;
  end if;
  v_text := btrim(regexp_replace(coalesce(v_note ->> 'text', ''), '\s+', ' ', 'g'));
  -- A descrição só vale para a mudança a que ela se refere.
  if v_text = '' or jsonb_typeof(v_note -> 'amount') is distinct from 'number'
    or (v_note ->> 'amount')::numeric <> v_after - v_before
  then
    v_text := 'Mudança na ficha, sem descrição';
  end if;
  insert into public.character_money_log (
    character_id, resource_key, amount, balance, description, author_id, by_gm
  )
  values (
    new.id, 'eb', (v_after - v_before)::integer, v_after::integer, left(v_text, 200), auth.uid(),
    auth.uid() is not null and auth.uid() <> new.owner_id
  );
  return new;
end;
$$;
revoke all on function private.characters_log_money() from public;
create trigger characters_02_money
  before insert or update of sheet on public.characters
  for each row execute function private.characters_log_money();

-- Soma ou tira edinhos na hora, com a linha travada: duas mudanças ao mesmo tempo valem as duas.
-- É por aqui que o mestre envia e retira, e que a API mexe no dinheiro.
create function public.cp_move_money(
  p_character_id uuid, p_amount integer, p_description text, p_allow_debt boolean default false
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_row public.characters;
  v_text text := left(btrim(regexp_replace(coalesce(p_description, ''), '\s+', ' ', 'g')), 200);
  v_money integer;
begin
  if not private.can_edit_character_play(p_character_id) then
    raise exception 'Você não pode mexer no dinheiro deste personagem.' using errcode = '42501';
  end if;
  if p_amount is null or p_amount = 0 or abs(p_amount::bigint) > 10000000 then
    raise exception 'Use um valor inteiro de 1 a 10.000.000.' using errcode = '22023';
  end if;
  if v_text = '' then
    raise exception 'Escreva do que é este valor.' using errcode = '22023';
  end if;
  select * into v_row from public.characters c where c.id = p_character_id for update;
  if v_row.system_id <> 'cyberpunk-red' then
    raise exception 'Edinhos são do Cyberpunk RED: esta ficha é de outro sistema.' using errcode = '22023';
  end if;
  v_money := private.cp_int(v_row.sheet -> 'money', 0) + p_amount;
  if p_amount < 0 and v_money < 0 and not coalesce(p_allow_debt, false) then
    raise exception 'Saldo insuficiente: a ficha tem %eb.', private.cp_int(v_row.sheet -> 'money', 0)
      using errcode = 'CVTRN';
  end if;
  if v_money < -10000000 or v_money > 1000000000 then
    raise exception 'O saldo passaria do limite da ficha.' using errcode = 'CVTRN';
  end if;
  update public.characters c
    set sheet = c.sheet || jsonb_build_object('money', v_money,
      'moneyNote', jsonb_build_object('text', v_text, 'amount', p_amount))
    where c.id = p_character_id
    returning * into v_row;
  return jsonb_build_object('money', v_money, 'version', v_row.version);
end;
$$;
revoke all on function public.cp_move_money(uuid, integer, text, boolean) from public, anon;
grant execute on function public.cp_move_money(uuid, integer, text, boolean)
  to authenticated, service_role;

-- --- 4. API ---------------------------------------------------------------------------------------
-- Igual à versão de 20261230100000, mais `cp_net_systems` (biblioteca) e `cp_move_money` (personagens).
create or replace function public.api_scope_for(p_method text, p_path text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  target text := lower(regexp_replace(coalesce(p_path, ''), '^/+', ''));
  obj text;
  is_write boolean := upper(coalesce(p_method, '')) not in ('GET', 'HEAD');
begin
  if target like 'rpc/%' then
    obj := substr(target, 5);
    return case
      -- Registro e idempotência servem a qualquer chave ('' = sem permissão específica).
      when obj in ('api_audit_log', 'api_idem_get', 'api_idem_put') then ''
      when obj in ('get_invite_preview', 'creature_revealed_stats', 'list_party_faces',
                    'list_character_token_images', 'list_creature_token_images',
                    'campaign_session_state', 'campaign_session_in_progress',
                    'purge_expired_call_transcripts', 'session_transcript_expired',
                    'api_image_read_permit', 'video_storage_usage',
                    'list_vehicle_recipients', 'api_file_read_permit', 'current_music',
                    'current_cutscene', 'search_book_entries',
                    'search_book_entries_page') then 'ler'
      when obj in ('api_image_upload_permit') then 'imagens'
      when obj in ('revoke_campaign_invite') then 'campanhas'
      when obj in ('reorder_session_blocks', 'duplicate_session',
                    'adjust_session_entity_hp', 'tick_session_entity_conditions',
                    'list_video_trash', 'clear_video_trash',
                    'api_file_upload_permit', 'api_file_delete_permit',
                    'play_music', 'control_music',
                    'play_cutscene', 'control_cutscene') then 'sessoes'
      when obj in ('set_character_npc_state') then 'biblioteca'
      when obj in ('create_character', 'set_character_npc_campaign', 'set_character_npc_listed',
                    'set_character_campaign', 'set_character_campaign_with_answers',
                    'adjust_character_resource', 'tick_character_conditions',
                    'transfer_vehicle', 'apply_body_transfer', 'revert_body_transfer', 'cp_move_money')
        then 'personagens'
      else null
    end;
  end if;
  obj := split_part(target, '/', 1);
  -- A conexão com o Spotify não sai por chave nenhuma, nem para ler.
  if obj = 'spotify_accounts' then
    return null;
  end if;
  if obj like 'api\_%' or obj in ('profiles', 'push_tokens', 'notifications') then
    return case when is_write then null else 'ler' end;
  end if;
  if not is_write then
    return 'ler';
  end if;
  return case
    when obj in ('campaigns', 'campaign_invites', 'campaign_notes') then 'campanhas'
    when obj in ('sessions', 'session_blocks', 'session_block_branches', 'campaign_boards',
                 'campaign_handouts', 'campaign_videos', 'session_cast',
                 'session_entities', 'encounters', 'encounter_combatants') then 'sessoes'
    when obj in ('creatures', 'creature_gm_data', 'library_folders', 'library_entries',
                 'cp_net_systems')
      then 'biblioteca'
    when obj in ('session_maps', 'map_tokens', 'session_map_secrets') then 'mapas'
    when obj in ('characters', 'character_resources', 'character_items', 'character_abilities',
                 'character_conditions')
      then 'personagens'
    else null
  end;
end;
$$;
