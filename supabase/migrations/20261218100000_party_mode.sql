-- =============================================================================
-- Modo Festa — 2026-12-18
--
-- RPG rápido de grupo: o mestre conduz pela tela grande (site) e os jogadores entram pelo app com
-- um código. Cada rodada: cena → ações escritas em segredo → votação secreta → revelação → dado.
--
-- Segurança:
--   * As tabelas só se leem (RLS) e só por quem está na sala. Ninguém escreve direto nelas: tudo
--     passa pelas funções `party_*`, que conferem a fase, o papel e o prazo numa transação.
--   * Antes da revelação, a ação e o voto de cada jogador só são lidos pelo próprio autor. Na
--     votação, as ações aparecem embaralhadas e sem autor, pela função `party_state`.
--   * Heróis e cartas valem o mesmo que em `packages/domain/src/party/rules.ts` (teste confere).
-- Só acrescenta: não altera nem apaga dados existentes.
-- =============================================================================

create table public.party_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJKMNP-Z2-9]{5}$'),
  gm_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default '' check (char_length(title) <= 80),
  status text not null default 'lobby'
    check (status in ('lobby', 'cena', 'escrevendo', 'votando', 'revelando', 'resultado', 'fim')),
  mode text not null default 'historia' check (mode in ('historia', 'combate')),
  timer_seconds integer not null default 60 check (timer_seconds between 0 and 300),
  phase_ends_at timestamptz,
  enemy_name text check (char_length(enemy_name) <= 80),
  enemy_hp integer check (enemy_hp between 0 and 500),
  enemy_max_hp integer check (enemy_max_hp between 1 and 500),
  enemy_damage integer check (enemy_damage between 0 and 20),
  version bigint not null default 0,
  expires_at timestamptz not null default now() + interval '12 hours',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);
comment on table public.party_rooms is 'Modo Festa: salas com código, mestre e a fase atual da rodada.';
create index party_rooms_gm_idx on public.party_rooms (gm_id, created_at desc);

create table public.party_players (
  room_id uuid not null references public.party_rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  hero text check (hero in ('guarda-farois', 'ladra-de-ecos', 'alquimista-de-bolso', 'bardo-de-sucata',
    'cartografa-errante', 'domador-de-nuvens', 'cozinheiro-de-batalha', 'relojoeira-runica')),
  points integer not null default 0 check (points >= 0),
  hp integer not null default 0 check (hp >= 0),
  max_hp integer not null default 0 check (max_hp >= 0),
  status text not null default 'ativo' check (status in ('ativo', 'removido')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create unique index party_players_hero_idx on public.party_players (room_id, hero)
  where hero is not null and status = 'ativo';
create index party_players_user_idx on public.party_players (user_id);

create table public.party_rounds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.party_rooms (id) on delete cascade,
  number integer not null check (number >= 1),
  kind text not null check (kind in ('cena', 'combate')),
  scene text not null default '' check (char_length(scene) <= 2000),
  revealed boolean not null default false,
  tied text[] not null default '{}',
  winner_submission_id uuid,
  winner_card text,
  roll integer check (roll between 1 and 20),
  outcome text check (outcome in ('desastre', 'falha', 'parcial', 'sucesso', 'epico')),
  attack_total integer,
  enemy_damage integer,
  hero_damage integer,
  heal integer,
  result_text text not null default '' check (char_length(result_text) <= 1000),
  created_at timestamptz not null default now(),
  unique (room_id, number)
);

create table public.party_submissions (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.party_rounds (id) on delete cascade,
  room_id uuid not null references public.party_rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 280),
  sort_key integer,
  hidden boolean not null default false,
  hidden_reason text check (char_length(hidden_reason) <= 200),
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (round_id, user_id)
);
alter table public.party_rounds
  add constraint party_rounds_winner_fkey foreign key (winner_submission_id)
  references public.party_submissions (id) on delete set null;

create table public.party_votes (
  round_id uuid not null references public.party_rounds (id) on delete cascade,
  room_id uuid not null references public.party_rooms (id) on delete cascade,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  submission_id uuid references public.party_submissions (id) on delete cascade,
  card text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (round_id, voter_id),
  check ((submission_id is null) <> (card is null))
);

-- -----------------------------------------------------------------------------
-- Regras fixas (as mesmas do pacote `domain`).
-- -----------------------------------------------------------------------------

create function private.party_hero_hp(p_hero text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_hero
    when 'guarda-farois' then 14
    when 'ladra-de-ecos' then 9
    when 'alquimista-de-bolso' then 10
    when 'bardo-de-sucata' then 10
    when 'cartografa-errante' then 11
    when 'domador-de-nuvens' then 10
    when 'cozinheiro-de-batalha' then 12
    when 'relojoeira-runica' then 9
  end;
$$;

-- {ataque, dano, redução, cura}; nulo para carta desconhecida.
create function private.party_card(p_card text)
returns integer[]
language sql
immutable
set search_path = ''
as $$
  select case p_card
    when 'investida' then array[3, 2, 0, 0]
    when 'grito' then array[5, 0, 0, 0]
    when 'mira' then array[1, 5, 0, 0]
    when 'armadilha' then array[2, 3, 0, 0]
    when 'muralha' then array[0, 0, 4, 0]
    when 'recuo' then array[1, 0, 3, 0]
    when 'curativo' then array[0, 0, 1, 2]
    when 'contragolpe' then array[0, 2, 2, 0]
  end;
$$;

create function private.party_is_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.party_rooms r where r.id = p_room_id and r.gm_id = (select auth.uid()))
    or exists (
      select 1 from public.party_players p
      where p.room_id = p_room_id and p.user_id = (select auth.uid()) and p.status = 'ativo'
    );
$$;
revoke all on function private.party_is_member(uuid) from public;
grant execute on function private.party_is_member(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Leitura (RLS). Nenhuma política de escrita: só as funções abaixo escrevem.
-- -----------------------------------------------------------------------------

alter table public.party_rooms enable row level security;
alter table public.party_players enable row level security;
alter table public.party_rounds enable row level security;
alter table public.party_submissions enable row level security;
alter table public.party_votes enable row level security;

create policy "Festa: quem está na sala vê a sala"
  on public.party_rooms for select to authenticated
  using (private.party_is_member(id));
create policy "Festa: quem está na sala vê os jogadores"
  on public.party_players for select to authenticated
  using (private.party_is_member(room_id));
create policy "Festa: quem está na sala vê as rodadas"
  on public.party_rounds for select to authenticated
  using (private.party_is_member(room_id));
-- Antes da revelação, só o autor. Depois, todos da sala; a ação ocultada, só o mestre e o autor.
create policy "Festa: ações ocultas até a revelação"
  on public.party_submissions for select to authenticated
  using (
    user_id = (select auth.uid())
    or (
      private.party_is_member(room_id)
      and exists (select 1 from public.party_rounds r where r.id = round_id and r.revealed)
      and (
        not hidden
        or exists (select 1 from public.party_rooms r where r.id = room_id and r.gm_id = (select auth.uid()))
      )
    )
  );
create policy "Festa: votos ocultos até a revelação"
  on public.party_votes for select to authenticated
  using (
    voter_id = (select auth.uid())
    or (
      private.party_is_member(room_id)
      and exists (select 1 from public.party_rounds r where r.id = round_id and r.revealed)
    )
  );

revoke all on table public.party_rooms, public.party_players, public.party_rounds,
  public.party_submissions, public.party_votes from anon, authenticated;
grant select on table public.party_rooms, public.party_players, public.party_rounds,
  public.party_submissions, public.party_votes to authenticated;
grant all on table public.party_rooms, public.party_players, public.party_rounds,
  public.party_submissions, public.party_votes to service_role;

-- -----------------------------------------------------------------------------
-- Funções internas
-- -----------------------------------------------------------------------------

-- Sala travada para o mestre (erro para os demais).
create function private.party_gm_room(p_room_id uuid)
returns public.party_rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms;
begin
  select * into v_room from public.party_rooms where id = p_room_id for update;
  if not found or v_room.gm_id is distinct from (select auth.uid()) then
    raise exception 'Só o mestre da sala faz isso.' using errcode = '42501';
  end if;
  if v_room.status = 'fim' then
    raise exception 'A partida já terminou.' using errcode = '22023';
  end if;
  return v_room;
end;
$$;

-- Sala travada para um jogador ativo, com herói.
create function private.party_player_room(p_room_id uuid)
returns public.party_rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms;
begin
  select * into v_room from public.party_rooms where id = p_room_id for update;
  if not found or not exists (
    select 1 from public.party_players p
    where p.room_id = p_room_id and p.user_id = (select auth.uid()) and p.status = 'ativo'
      and p.hero is not null
  ) then
    raise exception 'Você não está nesta partida.' using errcode = '42501';
  end if;
  if v_room.status = 'fim' then
    raise exception 'A partida já terminou.' using errcode = '22023';
  end if;
  return v_room;
end;
$$;

create function private.party_check_deadline(p_room public.party_rooms)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_room.phase_ends_at is not null and now() > p_room.phase_ends_at + interval '2 seconds' then
    raise exception 'O tempo acabou.' using errcode = '22023';
  end if;
end;
$$;

create function private.party_current_round(p_room_id uuid)
returns public.party_rounds
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.party_rounds where room_id = p_room_id order by number desc limit 1;
$$;

-- Avisa as telas (Realtime) e anda o relógio da sala.
create function private.party_touch(p_room_id uuid, p_status text default null, p_ends timestamptz default null,
  p_set_ends boolean default false)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.party_rooms
  set version = version + 1,
      updated_at = now(),
      status = coalesce(p_status, status),
      phase_ends_at = case when p_set_ends then p_ends when p_status is not null then null else phase_ends_at end
  where id = p_room_id;
$$;

create function private.party_deadline(p_seconds integer)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select case when coalesce(p_seconds, 0) <= 0 then null
    else now() + make_interval(secs => least(300, greatest(15, p_seconds))) end;
$$;

revoke all on function private.party_gm_room(uuid), private.party_player_room(uuid),
  private.party_check_deadline(public.party_rooms), private.party_current_round(uuid),
  private.party_touch(uuid, text, timestamptz, boolean), private.party_deadline(integer),
  private.party_hero_hp(text), private.party_card(text) from public;

-- -----------------------------------------------------------------------------
-- Sala e lobby
-- -----------------------------------------------------------------------------

create function public.party_create_room(p_title text default '', p_timer integer default 60)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text;
  v_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Entre na sua conta.' using errcode = '42501';
  end if;
  if (select count(*) from public.party_rooms r
      where r.gm_id = (select auth.uid()) and r.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Muitas salas criadas na última hora. Use uma das que já estão abertas.' using errcode = '22023';
  end if;
  loop
    select string_agg(substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1), '')
      into v_code from generate_series(1, 5);
    exit when not exists (select 1 from public.party_rooms r where r.code = v_code);
  end loop;
  insert into public.party_rooms (code, gm_id, title, timer_seconds)
  values (v_code, (select auth.uid()), left(btrim(coalesce(p_title, '')), 80),
          case when coalesce(p_timer, 0) <= 0 then 0 else least(300, greatest(15, p_timer)) end)
  returning id into v_id;
  return v_id;
end;
$$;

-- Entra pelo código. Quem já está na sala volta para ela (sem duplicar).
create function public.party_join(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_room public.party_rooms;
  v_status text;
begin
  if v_user is null then
    raise exception 'Entre na sua conta.' using errcode = '42501';
  end if;
  select * into v_room from public.party_rooms
  where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
  for update;
  if not found or v_room.status = 'fim' then
    raise exception 'Sala não encontrada ou já encerrada. Confira o código.' using errcode = 'P0002';
  end if;
  if v_room.gm_id = v_user then
    return v_room.id;
  end if;
  select p.status into v_status from public.party_players p where p.room_id = v_room.id and p.user_id = v_user;
  if v_status = 'removido' then
    raise exception 'O mestre tirou você desta sala.' using errcode = '42501';
  elsif v_status = 'ativo' then
    return v_room.id;
  end if;
  if v_room.expires_at < now() then
    raise exception 'Este código expirou. Peça um novo ao mestre.' using errcode = '22023';
  end if;
  if v_room.status <> 'lobby' then
    raise exception 'A partida já começou. Peça ao mestre para abrir outra sala.' using errcode = '22023';
  end if;
  if (select count(*) from public.party_players p where p.room_id = v_room.id and p.status = 'ativo') >= 8 then
    raise exception 'A sala está cheia (8 jogadores).' using errcode = '22023';
  end if;
  insert into public.party_players (room_id, user_id) values (v_room.id, v_user);
  perform private.party_touch(v_room.id);
  return v_room.id;
end;
$$;

create function public.party_pick_hero(p_room_id uuid, p_hero text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_room public.party_rooms;
  v_hp integer := private.party_hero_hp(p_hero);
begin
  select * into v_room from public.party_rooms where id = p_room_id for update;
  if not found or not exists (
    select 1 from public.party_players p where p.room_id = p_room_id and p.user_id = v_user and p.status = 'ativo'
  ) then
    raise exception 'Você não está nesta sala.' using errcode = '42501';
  end if;
  if v_room.status <> 'lobby' then
    raise exception 'O herói só muda antes de a partida começar.' using errcode = '22023';
  end if;
  if v_hp is null then
    raise exception 'Herói desconhecido.' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.party_players p
    where p.room_id = p_room_id and p.hero = p_hero and p.status = 'ativo' and p.user_id <> v_user
  ) then
    raise exception 'Outra pessoa já escolheu este herói.' using errcode = '23505';
  end if;
  update public.party_players set hero = p_hero, hp = v_hp, max_hp = v_hp
  where room_id = p_room_id and user_id = v_user;
  perform private.party_touch(p_room_id);
end;
$$;

create function public.party_remove_player(p_room_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms := private.party_gm_room(p_room_id);
  v_round public.party_rounds := private.party_current_round(p_room_id);
begin
  update public.party_players set status = 'removido', hero = null
  where room_id = p_room_id and user_id = p_user_id and status = 'ativo';
  if not found then
    raise exception 'Jogador não encontrado.' using errcode = 'P0002';
  end if;
  -- Na rodada aberta, o que ele mandou sai (o voto e a ação ainda não revelados).
  if v_round.id is not null and not v_round.revealed then
    delete from public.party_votes where round_id = v_round.id and voter_id = p_user_id;
    delete from public.party_submissions where round_id = v_round.id and user_id = p_user_id;
  end if;
  perform private.party_touch(v_room.id);
end;
$$;

create function public.party_close_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms := private.party_gm_room(p_room_id);
begin
  update public.party_rooms set closed_at = now() where id = v_room.id;
  perform private.party_touch(v_room.id, 'fim');
end;
$$;

-- -----------------------------------------------------------------------------
-- Rodada de história
-- -----------------------------------------------------------------------------

-- Começa uma cena (ou edita a cena aberta). No lobby, todo jogador precisa ter herói.
create function public.party_start_scene(p_room_id uuid, p_scene text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms := private.party_gm_room(p_room_id);
  v_round public.party_rounds := private.party_current_round(p_room_id);
  v_scene text := btrim(coalesce(p_scene, ''));
begin
  if char_length(v_scene) not between 1 and 2000 then
    raise exception 'Escreva a cena (até 2000 caracteres).' using errcode = '22023';
  end if;
  if v_room.status not in ('lobby', 'cena', 'revelando', 'resultado') then
    raise exception 'Termine a rodada atual antes de começar outra cena.' using errcode = '22023';
  end if;
  if v_room.status = 'lobby' then
    if not exists (select 1 from public.party_players p where p.room_id = p_room_id and p.status = 'ativo') then
      raise exception 'Espere pelo menos um jogador entrar.' using errcode = '22023';
    end if;
    if exists (select 1 from public.party_players p
               where p.room_id = p_room_id and p.status = 'ativo' and p.hero is null) then
      raise exception 'Todo mundo precisa escolher um herói.' using errcode = '22023';
    end if;
  end if;
  if v_room.status = 'cena' and v_round.kind = 'cena' then
    update public.party_rounds set scene = v_scene where id = v_round.id;
  else
    insert into public.party_rounds (room_id, number, kind, scene)
    values (p_room_id, coalesce(v_round.number, 0) + 1, 'cena', v_scene);
    update public.party_rooms
    set mode = 'historia', enemy_name = null, enemy_hp = null, enemy_max_hp = null, enemy_damage = null
    where id = p_room_id;
  end if;
  perform private.party_touch(p_room_id, 'cena');
end;
$$;

create function public.party_open_writing(p_room_id uuid, p_seconds integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms := private.party_gm_room(p_room_id);
begin
  if v_room.status <> 'cena' or v_room.mode <> 'historia' then
    raise exception 'Abra a escrita a partir de uma cena.' using errcode = '22023';
  end if;
  update public.party_rooms set timer_seconds = greatest(0, least(300, coalesce(p_seconds, 0)))
  where id = p_room_id;
  perform private.party_touch(p_room_id, 'escrevendo', private.party_deadline(p_seconds), true);
end;
$$;

create function public.party_submit(p_room_id uuid, p_text text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms := private.party_player_room(p_room_id);
  v_round public.party_rounds := private.party_current_round(p_room_id);
  v_text text := btrim(coalesce(p_text, ''));
begin
  if v_room.status <> 'escrevendo' then
    raise exception 'Não é hora de escrever a ação.' using errcode = '22023';
  end if;
  perform private.party_check_deadline(v_room);
  if char_length(v_text) not between 1 and 280 then
    raise exception 'A ação precisa ter de 1 a 280 caracteres.' using errcode = '22023';
  end if;
  insert into public.party_submissions (round_id, room_id, user_id, text)
  values (v_round.id, p_room_id, (select auth.uid()), v_text)
  on conflict (round_id, user_id) do update set text = excluded.text, updated_at = now();
  perform private.party_touch(p_room_id);
end;
$$;

-- Fecha a escrita (mesmo antes do timer) e abre a votação, com as ações embaralhadas.
create function public.party_open_voting(p_room_id uuid, p_seconds integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms := private.party_gm_room(p_room_id);
  v_round public.party_rounds := private.party_current_round(p_room_id);
begin
  if v_room.status <> 'escrevendo' then
    raise exception 'A votação abre depois da escrita.' using errcode = '22023';
  end if;
  update public.party_submissions s set sort_key = shuffled.position
  from (
    select id, row_number() over (order by random()) as position
    from public.party_submissions where round_id = v_round.id
  ) shuffled
  where s.id = shuffled.id;
  perform private.party_touch(p_room_id, 'votando', private.party_deadline(p_seconds), true);
end;
$$;

-- O mestre oculta (ou devolve) uma ação na votação. O registro fica; os votos nela são desfeitos.
create function public.party_hide_submission(p_submission_id uuid, p_hidden boolean, p_reason text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_submission public.party_submissions;
  v_room public.party_rooms;
  v_round public.party_rounds;
begin
  select * into v_submission from public.party_submissions where id = p_submission_id;
  if not found then
    raise exception 'Ação não encontrada.' using errcode = 'P0002';
  end if;
  v_room := private.party_gm_room(v_submission.room_id);
  v_round := private.party_current_round(v_room.id);
  if v_room.status <> 'votando' or v_round.id <> v_submission.round_id then
    raise exception 'Só dá para ocultar uma ação durante a votação.' using errcode = '22023';
  end if;
  update public.party_submissions
  set hidden = p_hidden,
      hidden_reason = case when p_hidden then left(btrim(coalesce(p_reason, '')), 200) end,
      hidden_at = case when p_hidden then now() end
  where id = p_submission_id;
  if p_hidden then
    delete from public.party_votes where submission_id = p_submission_id;
  end if;
  perform private.party_touch(v_room.id);
end;
$$;

-- Voto: na história, numa ação (nunca a própria); no combate, numa carta.
create function public.party_vote(p_room_id uuid, p_option text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_room public.party_rooms := private.party_player_room(p_room_id);
  v_round public.party_rounds := private.party_current_round(p_room_id);
  v_submission public.party_submissions;
begin
  if v_room.status <> 'votando' then
    raise exception 'A votação não está aberta.' using errcode = '22023';
  end if;
  perform private.party_check_deadline(v_room);
  if v_round.kind = 'combate' then
    if private.party_card(p_option) is null then
      raise exception 'Carta desconhecida.' using errcode = '22023';
    end if;
    insert into public.party_votes (round_id, room_id, voter_id, card)
    values (v_round.id, p_room_id, v_user, p_option)
    on conflict (round_id, voter_id) do update set card = excluded.card, submission_id = null, updated_at = now();
  else
    select * into v_submission from public.party_submissions
    where round_id = v_round.id and id::text = p_option and not hidden;
    if not found then
      raise exception 'Essa ação não está na votação.' using errcode = '22023';
    end if;
    if v_submission.user_id = v_user then
      raise exception 'Você não pode votar na sua própria ação.' using errcode = '22023';
    end if;
    insert into public.party_votes (round_id, room_id, voter_id, submission_id)
    values (v_round.id, p_room_id, v_user, v_submission.id)
    on conflict (round_id, voter_id) do update set submission_id = excluded.submission_id, card = null, updated_at = now();
  end if;
  perform private.party_touch(p_room_id);
end;
$$;

-- Fecha a votação e apura. Empate: o mestre escolhe entre as empatadas (`party_choose_winner`).
create function public.party_reveal(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms := private.party_gm_room(p_room_id);
  v_round public.party_rounds := private.party_current_round(p_room_id);
  v_top text[];
begin
  if v_room.status <> 'votando' then
    raise exception 'Não há votação aberta.' using errcode = '22023';
  end if;
  if v_round.kind = 'combate' then
    with options as (
      select key from unnest(array['investida', 'grito', 'mira', 'armadilha', 'muralha', 'recuo',
        'curativo', 'contragolpe']) key
    ), counted as (
      select o.key, (select count(*) from public.party_votes v where v.round_id = v_round.id and v.card = o.key) as votes
      from options o
    )
    select array_agg(key order by key) into v_top from counted where votes = (select max(votes) from counted);
  else
    with counted as (
      select s.id::text as key,
        (select count(*) from public.party_votes v where v.round_id = v_round.id and v.submission_id = s.id) as votes
      from public.party_submissions s where s.round_id = v_round.id and not s.hidden
    )
    select array_agg(key order by key) into v_top from counted where votes = (select max(votes) from counted);
  end if;
  v_top := coalesce(v_top, '{}');
  update public.party_rounds
  set revealed = true, tied = case when cardinality(v_top) > 1 then v_top else '{}' end
  where id = v_round.id;
  -- Ramos separados: o nome da carta não pode passar por uma conversão para uuid.
  if cardinality(v_top) = 1 and v_round.kind = 'combate' then
    update public.party_rounds set winner_card = v_top[1] where id = v_round.id;
  elsif cardinality(v_top) = 1 then
    update public.party_rounds set winner_submission_id = v_top[1]::uuid where id = v_round.id;
  end if;
  perform private.party_touch(p_room_id, 'revelando');
end;
$$;

create function public.party_choose_winner(p_room_id uuid, p_option text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms := private.party_gm_room(p_room_id);
  v_round public.party_rounds := private.party_current_round(p_room_id);
begin
  if v_room.status <> 'revelando' or cardinality(v_round.tied) = 0 then
    raise exception 'Não há empate para desfazer.' using errcode = '22023';
  end if;
  if not (p_option = any (v_round.tied)) then
    raise exception 'Escolha uma das opções empatadas.' using errcode = '22023';
  end if;
  if v_round.kind = 'combate' then
    update public.party_rounds set tied = '{}', winner_card = p_option where id = v_round.id;
  else
    update public.party_rounds set tied = '{}', winner_submission_id = p_option::uuid where id = v_round.id;
  end if;
  perform private.party_touch(p_room_id);
end;
$$;

-- Rola o d20 no servidor. História: faixa do resultado e +1 ponto para o autor da ação vencedora.
-- Combate: aplica a carta vencedora no inimigo e nos heróis.
create function public.party_roll(p_room_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms := private.party_gm_room(p_room_id);
  v_round public.party_rounds := private.party_current_round(p_room_id);
  v_roll integer := 1 + floor(random() * 20)::int;
  v_card integer[];
  v_total integer;
  v_hit boolean;
  v_enemy integer := 0;
  v_hero integer := 0;
  v_author uuid;
begin
  if v_room.status <> 'revelando' then
    raise exception 'O dado rola depois da revelação.' using errcode = '22023';
  end if;
  if v_round.winner_submission_id is null and v_round.winner_card is null then
    raise exception 'Ainda não há ação vencedora.' using errcode = '22023';
  end if;
  if v_round.kind = 'cena' then
    select user_id into v_author from public.party_submissions where id = v_round.winner_submission_id;
    update public.party_rounds
    set roll = v_roll,
        outcome = case when v_roll = 1 then 'desastre' when v_roll <= 8 then 'falha'
          when v_roll <= 15 then 'parcial' when v_roll <= 19 then 'sucesso' else 'epico' end
    where id = v_round.id;
    update public.party_players set points = points + 1
    where room_id = p_room_id and user_id = v_author and status = 'ativo';
  else
    v_card := private.party_card(v_round.winner_card);
    v_total := v_roll + v_card[1];
    v_hit := v_roll <> 1 and (v_roll = 20 or v_total >= 10);
    if v_hit then
      v_enemy := least(coalesce(v_room.enemy_hp, 0), (6 + v_card[2]) * case when v_roll = 20 then 2 else 1 end);
    end if;
    if coalesce(v_room.enemy_hp, 0) - v_enemy > 0 then
      v_hero := greatest(0, coalesce(v_room.enemy_damage, 0) - v_card[3]);
    end if;
    update public.party_rooms set enemy_hp = enemy_hp - v_enemy where id = p_room_id;
    update public.party_players
    set hp = least(max_hp, greatest(0, hp - v_hero) + v_card[4])
    where room_id = p_room_id and status = 'ativo' and hero is not null;
    -- Inimigo derrotado: +1 ponto para cada herói.
    if coalesce(v_room.enemy_hp, 0) - v_enemy <= 0 then
      update public.party_players set points = points + 1
      where room_id = p_room_id and status = 'ativo' and hero is not null;
    end if;
    update public.party_rounds
    set roll = v_roll, attack_total = v_total, enemy_damage = v_enemy, hero_damage = v_hero, heal = v_card[4]
    where id = v_round.id;
  end if;
  perform private.party_touch(p_room_id, 'resultado');
  return v_roll;
end;
$$;

create function public.party_set_result(p_room_id uuid, p_text text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms := private.party_gm_room(p_room_id);
  v_round public.party_rounds := private.party_current_round(p_room_id);
begin
  if v_room.status not in ('revelando', 'resultado') then
    raise exception 'O desfecho é escrito depois da revelação.' using errcode = '22023';
  end if;
  update public.party_rounds set result_text = left(btrim(coalesce(p_text, '')), 1000) where id = v_round.id;
  perform private.party_touch(p_room_id);
end;
$$;

-- -----------------------------------------------------------------------------
-- Combate
-- -----------------------------------------------------------------------------

create function public.party_start_combat(p_room_id uuid, p_enemy text, p_hp integer, p_damage integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms := private.party_gm_room(p_room_id);
  v_round public.party_rounds := private.party_current_round(p_room_id);
  v_name text := left(btrim(coalesce(p_enemy, '')), 80);
begin
  if v_room.status not in ('cena', 'revelando', 'resultado') then
    raise exception 'O combate começa a partir de uma cena.' using errcode = '22023';
  end if;
  if v_name = '' or coalesce(p_hp, 0) not between 1 and 500 or coalesce(p_damage, -1) not between 0 and 20 then
    raise exception 'Dê nome ao inimigo, PV de 1 a 500 e dano de 0 a 20.' using errcode = '22023';
  end if;
  update public.party_rooms
  set mode = 'combate', enemy_name = v_name, enemy_hp = p_hp, enemy_max_hp = p_hp, enemy_damage = p_damage
  where id = p_room_id;
  insert into public.party_rounds (room_id, number, kind, scene)
  values (p_room_id, coalesce(v_round.number, 0) + 1, 'combate', 'Combate contra ' || v_name || '.');
  perform private.party_touch(p_room_id, 'cena');
end;
$$;

-- Um turno de combate: votação das cartas (o turno seguinte nasce do resultado do anterior).
create function public.party_combat_turn(p_room_id uuid, p_seconds integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms := private.party_gm_room(p_room_id);
  v_round public.party_rounds := private.party_current_round(p_room_id);
begin
  if v_room.mode <> 'combate' or v_room.status not in ('cena', 'resultado') then
    raise exception 'Não há combate esperando o próximo turno.' using errcode = '22023';
  end if;
  if coalesce(v_room.enemy_hp, 0) <= 0 then
    raise exception 'O inimigo já foi derrotado.' using errcode = '22023';
  end if;
  if v_room.status = 'resultado' then
    insert into public.party_rounds (room_id, number, kind, scene)
    values (p_room_id, v_round.number + 1, 'combate', 'Combate contra ' || v_room.enemy_name || '.');
  end if;
  perform private.party_touch(p_room_id, 'votando', private.party_deadline(p_seconds), true);
end;
$$;

create function public.party_end_combat(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.party_rooms := private.party_gm_room(p_room_id);
begin
  if v_room.mode <> 'combate' or v_room.status not in ('cena', 'revelando', 'resultado') then
    raise exception 'Termine o turno antes de encerrar o combate.' using errcode = '22023';
  end if;
  update public.party_rooms set mode = 'historia' where id = p_room_id;
  perform private.party_touch(p_room_id, 'resultado');
end;
$$;

-- -----------------------------------------------------------------------------
-- Leitura da partida: tudo o que a pessoa pode ver, num só lugar.
-- -----------------------------------------------------------------------------

create function public.party_state(p_room_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_room public.party_rooms;
  v_round public.party_rounds;
  v_gm boolean;
  v_options jsonb := '[]';
  v_show_ballot boolean;
begin
  select * into v_room from public.party_rooms where id = p_room_id;
  if not found or not private.party_is_member(p_room_id) then
    raise exception 'Você não está nesta sala.' using errcode = '42501';
  end if;
  v_gm := v_room.gm_id = v_user;
  v_round := private.party_current_round(p_room_id);
  v_show_ballot := v_round.id is not null and v_room.status in ('votando', 'revelando', 'resultado', 'fim')
    and (v_room.status <> 'fim' or v_round.revealed);

  if v_show_ballot and v_round.kind = 'combate' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.key,
      'votes', case when v_round.revealed then
        (select count(*) from public.party_votes v where v.round_id = v_round.id and v.card = c.key) end
    ) order by c.position), '[]') into v_options
    from unnest(array['investida', 'grito', 'mira', 'armadilha', 'muralha', 'recuo', 'curativo', 'contragolpe'])
      with ordinality as c(key, position);
  elsif v_show_ballot then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id,
      'text', s.text,
      'mine', s.user_id = v_user,
      'hidden', s.hidden,
      'hiddenReason', case when v_gm or s.user_id = v_user then s.hidden_reason end,
      'authorId', case when v_round.revealed then s.user_id end,
      'authorName', case when v_round.revealed then pr.display_name end,
      'votes', case when v_round.revealed then
        (select count(*) from public.party_votes v where v.round_id = v_round.id and v.submission_id = s.id) end
    ) order by s.sort_key nulls last, s.id), '[]') into v_options
    from public.party_submissions s
    join public.profiles pr on pr.id = s.user_id
    where s.round_id = v_round.id and (not s.hidden or v_gm or s.user_id = v_user);
  end if;

  return jsonb_build_object(
    'now', now(),
    'me', v_user,
    'isGm', v_gm,
    'room', jsonb_build_object(
      'id', v_room.id, 'code', v_room.code, 'title', v_room.title, 'status', v_room.status,
      'mode', v_room.mode, 'timerSeconds', v_room.timer_seconds, 'phaseEndsAt', v_room.phase_ends_at,
      'enemyName', v_room.enemy_name, 'enemyHp', v_room.enemy_hp, 'enemyMaxHp', v_room.enemy_max_hp,
      'enemyDamage', v_room.enemy_damage, 'expiresAt', v_room.expires_at, 'version', v_room.version,
      'gmName', (select display_name from public.profiles where id = v_room.gm_id)
    ),
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'userId', p.user_id, 'name', pr.display_name, 'hero', p.hero, 'points', p.points,
        'hp', p.hp, 'maxHp', p.max_hp,
        'submitted', v_round.kind = 'cena' and exists (
          select 1 from public.party_submissions s where s.round_id = v_round.id and s.user_id = p.user_id),
        'voted', exists (select 1 from public.party_votes v where v.round_id = v_round.id and v.voter_id = p.user_id)
      ) order by p.joined_at), '[]')
      from public.party_players p join public.profiles pr on pr.id = p.user_id
      where p.room_id = p_room_id and p.status = 'ativo'
    ),
    'round', case when v_round.id is null then null else jsonb_build_object(
      'id', v_round.id, 'number', v_round.number, 'kind', v_round.kind, 'scene', v_round.scene,
      'revealed', v_round.revealed, 'tied', to_jsonb(v_round.tied),
      'winnerId', coalesce(v_round.winner_submission_id::text, v_round.winner_card),
      'roll', v_round.roll, 'outcome', v_round.outcome, 'attackTotal', v_round.attack_total,
      'enemyDamage', v_round.enemy_damage, 'heroDamage', v_round.hero_damage, 'heal', v_round.heal,
      'resultText', v_round.result_text
    ) end,
    'options', v_options,
    'mySubmission', (select s.text from public.party_submissions s where s.round_id = v_round.id and s.user_id = v_user),
    'myVote', (select coalesce(v.submission_id::text, v.card) from public.party_votes v
               where v.round_id = v_round.id and v.voter_id = v_user),
    'history', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'number', r.number, 'kind', r.kind, 'scene', r.scene,
        'winnerText', case when s.hidden then null else s.text end,
        'winnerName', pr.display_name, 'card', r.winner_card, 'roll', r.roll, 'outcome', r.outcome,
        'enemyDamage', r.enemy_damage, 'heroDamage', r.hero_damage, 'resultText', r.result_text
      ) order by r.number), '[]')
      from public.party_rounds r
      left join public.party_submissions s on s.id = r.winner_submission_id
      left join public.profiles pr on pr.id = s.user_id
      where r.room_id = p_room_id and r.revealed
    )
  );
end;
$$;

-- Salas em que a pessoa está (para voltar a elas). Encerradas, só as das últimas 48 horas.
create function public.party_my_rooms()
returns table (id uuid, code text, title text, status text, is_gm boolean, hero text, updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.code, r.title, r.status, r.gm_id = (select auth.uid()), p.hero, r.updated_at
  from public.party_rooms r
  left join public.party_players p on p.room_id = r.id and p.user_id = (select auth.uid())
  where (r.gm_id = (select auth.uid()) or p.status = 'ativo')
    and (r.status <> 'fim' or r.updated_at > now() - interval '48 hours')
  order by r.updated_at desc
  limit 20;
$$;

do $$
declare
  v_fn text;
begin
  foreach v_fn in array array[
    'party_create_room(text, integer)', 'party_join(text)', 'party_pick_hero(uuid, text)',
    'party_remove_player(uuid, uuid)', 'party_close_room(uuid)', 'party_start_scene(uuid, text)',
    'party_open_writing(uuid, integer)', 'party_submit(uuid, text)', 'party_open_voting(uuid, integer)',
    'party_hide_submission(uuid, boolean, text)', 'party_vote(uuid, text)', 'party_reveal(uuid)',
    'party_choose_winner(uuid, text)', 'party_roll(uuid)', 'party_set_result(uuid, text)',
    'party_start_combat(uuid, text, integer, integer)', 'party_combat_turn(uuid, integer)',
    'party_end_combat(uuid)', 'party_state(uuid)', 'party_my_rooms()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', v_fn);
    execute format('grant execute on function public.%s to authenticated', v_fn);
  end loop;
end;
$$;

-- Tempo real: toda mudança passa pela sala (`version`), e as telas recarregam o estado.
alter publication supabase_realtime add table public.party_rooms;
