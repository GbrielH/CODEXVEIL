-- API do Muse (20/12/2026): cada usuário gera chaves para o próprio Muse agir na própria conta.
--
-- Como a chave age COMO o dono, sem segredo novo no site:
-- 1. O site recebe a chave e chama `api_key_begin(chave)`. O banco confere o hash (a chave nunca é
--    guardada), aplica o limite por chave e devolve um bilhete aleatório que vale 2 minutos.
-- 2. As chamadas seguintes ao PostgREST levam o bilhete no cabeçalho `x-codexveil-ticket`. O gancho
--    `api_pre_request` (pgrst.db_pre_request) valida o bilhete, confere se a permissão da chave cobre
--    a tabela/função e o método, e troca a requisição para o papel `authenticated` com o `sub` do
--    dono. Daí em diante vale o RLS de sempre: a chave só faz o que o dono faria clicando.
-- 3. Requisição sem o cabeçalho passa direto (o gancho retorna na primeira linha).
--
-- Chaves, bilhetes e uso só mudam por estas funções; a própria chave não cria, muda nem revoga
-- chave (o gancho barra as tabelas `api_*` e as políticas exigem sessão normal).

-- --- Tabelas -----------------------------------------------------------------------------------

create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  prefix text not null check (prefix ~ '^cvk_[A-Za-z0-9_-]{6}$'),
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  scopes text[] not null check (
    cardinality(scopes) between 1 and 7
    and scopes <@ array['ler', 'campanhas', 'sessoes', 'biblioteca', 'mapas', 'personagens', 'imagens']
  ),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  first_used_at timestamptz,
  last_used_at timestamptz,
  last_used_ip text check (char_length(last_used_ip) <= 64),
  calls_day date,
  calls_today integer not null default 0
);
create index api_keys_user_idx on public.api_keys (user_id, created_at desc);

alter table public.api_keys enable row level security;

-- Só sessão normal (sem `api_key_id` no token) gera, lista e revoga; nunca a própria chave.
create policy "dono lê as próprias chaves" on public.api_keys
  for select to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt()) ->> 'api_key_id' is null);
create policy "dono cria chave" on public.api_keys
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select auth.jwt()) ->> 'api_key_id' is null
    and revoked_at is null
  );
create policy "dono revoga chave" on public.api_keys
  for update to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt()) ->> 'api_key_id' is null)
  with check (user_id = (select auth.uid()));

revoke all on public.api_keys from anon, authenticated;
grant select (
  id, user_id, name, prefix, scopes, created_at, expires_at, revoked_at, first_used_at,
  last_used_at, last_used_ip, calls_day, calls_today
) on public.api_keys to authenticated;
grant insert (name, prefix, key_hash, scopes, expires_at) on public.api_keys to authenticated;
grant update (revoked_at) on public.api_keys to authenticated;

-- Até 20 chaves ativas por pessoa; revogar não volta atrás.
create function private.check_api_key_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (
      select count(*) from public.api_keys
      where user_id = new.user_id and revoked_at is null
        and (expires_at is null or expires_at > now())
    ) >= 20 then
      raise exception 'Limite de 20 chaves ativas: revogue uma antes de gerar outra.'
        using errcode = 'P0001';
    end if;
    if new.expires_at is not null and new.expires_at <= now() then
      raise exception 'A expiração precisa ser no futuro.' using errcode = '22023';
    end if;
  elsif old.revoked_at is not null and new.revoked_at is distinct from old.revoked_at then
    raise exception 'Chave já revogada.' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function private.check_api_key_change() from public;
create trigger api_keys_check
  before insert or update on public.api_keys
  for each row execute function private.check_api_key_change();

-- Uso por minuto (limite) e bilhetes: só as funções abaixo mexem.
create table private.api_key_usage (
  key_id uuid not null references public.api_keys (id) on delete cascade,
  minute timestamptz not null,
  calls integer not null default 0,
  primary key (key_id, minute)
);
create table private.api_tickets (
  ticket_hash text primary key,
  key_id uuid not null references public.api_keys (id) on delete cascade,
  user_id uuid not null,
  scopes text[] not null,
  expires_at timestamptz not null
);
create index api_tickets_expires_idx on private.api_tickets (expires_at);

-- O que o Muse fez: ação, alvo e quando; nunca o corpo da requisição nem a chave.
create table public.api_audit (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  key_id uuid references public.api_keys (id) on delete set null,
  key_name text not null default '',
  action text not null check (char_length(action) between 1 and 80),
  target_type text not null default '' check (char_length(target_type) <= 40),
  target_id text not null default '' check (char_length(target_id) <= 80),
  created_at timestamptz not null default now()
);
create index api_audit_user_idx on public.api_audit (user_id, created_at desc);
alter table public.api_audit enable row level security;
create policy "dono lê o que o Muse fez" on public.api_audit
  for select to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt()) ->> 'api_key_id' is null);
revoke all on public.api_audit from anon, authenticated;
grant select on public.api_audit to authenticated;

-- Repetir a mesma criação com o mesmo Idempotency-Key devolve a primeira resposta (24 h).
create table private.api_idempotency (
  key_id uuid not null references public.api_keys (id) on delete cascade,
  idem text not null,
  method text not null,
  path text not null,
  status integer not null,
  body jsonb not null,
  created_at timestamptz not null default now(),
  primary key (key_id, idem)
);

-- --- Começo de cada chamada ---------------------------------------------------------------------

create function public.api_key_begin(p_key text, p_ip text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.api_keys;
  n_calls integer;
  ticket text;
begin
  if p_key is null or p_key !~ '^cvk_[A-Za-z0-9_-]{40,80}$' then
    return jsonb_build_object('erro', 'chave_invalida');
  end if;
  select * into k from public.api_keys
  where key_hash = encode(extensions.digest(p_key, 'sha256'), 'hex');
  if not found then
    return jsonb_build_object('erro', 'chave_invalida');
  end if;
  if k.revoked_at is not null then
    return jsonb_build_object('erro', 'chave_revogada');
  end if;
  if k.expires_at is not null and k.expires_at <= now() then
    return jsonb_build_object('erro', 'chave_expirada');
  end if;

  insert into private.api_key_usage as u (key_id, minute, calls)
  values (k.id, date_trunc('minute', now()), 1)
  on conflict (key_id, minute) do update set calls = u.calls + 1
  returning u.calls into n_calls;
  if n_calls > 300 then
    return jsonb_build_object(
      'erro', 'limite_excedido',
      'tentar_em', greatest(1, 60 - floor(extract(second from now()))::int)
    );
  end if;

  update public.api_keys
  set calls_today = case when calls_day = current_date then calls_today + 1 else 1 end,
      calls_day = current_date,
      last_used_at = now(),
      first_used_at = coalesce(first_used_at, now()),
      last_used_ip = left(nullif(btrim(p_ip), ''), 64)
  where id = k.id
  returning calls_today into n_calls;
  if n_calls > 20000 then
    return jsonb_build_object(
      'erro', 'limite_excedido',
      'tentar_em', greatest(60, extract(epoch from (date_trunc('day', now()) + interval '1 day' - now()))::int)
    );
  end if;

  delete from private.api_tickets where expires_at < now();
  delete from private.api_key_usage where minute < now() - interval '2 hours';
  delete from private.api_idempotency where created_at < now() - interval '24 hours';

  ticket := encode(extensions.gen_random_bytes(32), 'hex');
  insert into private.api_tickets (ticket_hash, key_id, user_id, scopes, expires_at)
  values (encode(extensions.digest(ticket, 'sha256'), 'hex'), k.id, k.user_id, k.scopes,
          now() + interval '2 minutes');

  return jsonb_build_object(
    'bilhete', ticket,
    'chave', jsonb_build_object(
      'id', k.id,
      'nome', k.name,
      'prefixo', k.prefix,
      'permissoes', k.scopes,
      'criada_em', k.created_at,
      'expira_em', k.expires_at,
      'primeiro_uso_em', coalesce(k.first_used_at, now())
    ),
    'dono', jsonb_build_object(
      'id', k.user_id,
      'nome', coalesce((select display_name from public.profiles where id = k.user_id), '')
    )
  );
end;
$$;
revoke all on function public.api_key_begin(text, text) from public;
grant execute on function public.api_key_begin(text, text) to anon, authenticated;

-- Dono e permissões do bilhete (vazio se não vale mais ou se a chave foi revogada/expirou).
create function public.api_ticket_owner(p_ticket text)
returns table (user_id uuid, key_id uuid, scopes text[])
language sql
stable
security definer
set search_path = ''
as $$
  select t.user_id, t.key_id, t.scopes
  from private.api_tickets t
  join public.api_keys k on k.id = t.key_id
  where p_ticket ~ '^[0-9a-f]{64}$'
    and t.ticket_hash = encode(extensions.digest(p_ticket, 'sha256'), 'hex')
    and t.expires_at > now()
    and k.revoked_at is null
    and (k.expires_at is null or k.expires_at > now());
$$;
revoke all on function public.api_ticket_owner(text) from public;
grant execute on function public.api_ticket_owner(text) to anon, authenticated;

-- --- Permissão por tabela/função ----------------------------------------------------------------

-- Que permissão a chave precisa para este método e caminho do PostgREST (`null` = proibido,
-- '' = qualquer chave).
-- Leitura de tabela pede "ler" (o RLS decide o resto). Escrita e funções só as listadas.
create function public.api_scope_for(p_method text, p_path text)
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
                    'campaign_session_state', 'campaign_session_in_progress') then 'ler'
      when obj in ('revoke_campaign_invite') then 'campanhas'
      when obj in ('reorder_session_blocks', 'duplicate_session') then 'sessoes'
      when obj in ('create_character', 'set_character_npc_campaign', 'set_character_npc_listed')
        then 'personagens'
      else null
    end;
  end if;
  obj := split_part(target, '/', 1);
  if obj like 'api\_%' or obj in ('profiles', 'push_tokens', 'notifications') then
    return case when is_write then null else 'ler' end;
  end if;
  if not is_write then
    return 'ler';
  end if;
  return case
    when obj in ('campaigns', 'campaign_invites', 'campaign_notes') then 'campanhas'
    when obj in ('sessions', 'session_blocks', 'campaign_boards', 'campaign_handouts') then 'sessoes'
    when obj in ('creatures', 'creature_gm_data') then 'biblioteca'
    when obj in ('session_maps', 'map_tokens', 'session_map_secrets', 'session_cast') then 'mapas'
    when obj in ('characters', 'character_resources', 'character_items', 'character_abilities')
      then 'personagens'
    else null
  end;
end;
$$;
revoke all on function public.api_scope_for(text, text) from public;
grant execute on function public.api_scope_for(text, text) to anon, authenticated;

-- --- Gancho do PostgREST ------------------------------------------------------------------------

create function public.api_pre_request()
returns void
language plpgsql
set search_path = ''
as $$
declare
  headers jsonb;
  ticket text;
  owner record;
  need text;
begin
  begin
    headers := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then
    return;
  end;
  ticket := headers ->> 'x-codexveil-ticket';
  if ticket is null then
    return;
  end if;

  select * into owner from public.api_ticket_owner(ticket);
  if not found or owner.user_id is null then
    raise sqlstate 'PT401' using message = 'Bilhete da API inválido ou vencido.';
  end if;
  need := public.api_scope_for(
    current_setting('request.method', true),
    current_setting('request.path', true)
  );
  if need is null or (need <> '' and not (need = any (owner.scopes))) then
    raise sqlstate 'PT403' using message = coalesce(
      'A chave não tem a permissão "' || need || '".',
      'A API não abre este recurso.'
    );
  end if;

  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', owner.user_id,
    'role', 'authenticated',
    'aud', 'authenticated',
    'api_key_id', owner.key_id,
    'api_scopes', to_jsonb(owner.scopes)
  )::text, true);
  perform set_config('request.jwt.claim.sub', owner.user_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('role', 'authenticated', true);
end;
$$;
revoke all on function public.api_pre_request() from public;
grant execute on function public.api_pre_request() to anon, authenticated;

alter role authenticator set pgrst.db_pre_request to 'public.api_pre_request';
notify pgrst, 'reload config';

-- --- Auditoria e idempotência (só com bilhete) --------------------------------------------------

create function public.api_audit_log(p_action text, p_target_type text, p_target_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  key uuid := nullif((select auth.jwt()) ->> 'api_key_id', '')::uuid;
begin
  if key is null then
    raise exception 'Só a API registra auditoria.' using errcode = '42501';
  end if;
  insert into public.api_audit (user_id, key_id, key_name, action, target_type, target_id)
  select k.user_id, k.id, k.name, left(p_action, 80), left(coalesce(p_target_type, ''), 40),
         left(coalesce(p_target_id, ''), 80)
  from public.api_keys k
  where k.id = key and k.user_id = (select auth.uid());
end;
$$;
revoke all on function public.api_audit_log(text, text, text) from public;
grant execute on function public.api_audit_log(text, text, text) to authenticated;

create function public.api_idem_get(p_idem text, p_method text, p_path text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('status', i.status, 'corpo', i.body, 'mesma_rota',
                            i.method = p_method and i.path = p_path)
  from private.api_idempotency i
  where i.key_id = nullif((select auth.jwt()) ->> 'api_key_id', '')::uuid
    and i.idem = p_idem;
$$;
revoke all on function public.api_idem_get(text, text, text) from public;
grant execute on function public.api_idem_get(text, text, text) to authenticated;

create function public.api_idem_put(p_idem text, p_method text, p_path text, p_status integer,
                                    p_body jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  key uuid := nullif((select auth.jwt()) ->> 'api_key_id', '')::uuid;
begin
  if key is null or p_idem is null or char_length(p_idem) not between 1 and 200 then
    return;
  end if;
  insert into private.api_idempotency (key_id, idem, method, path, status, body)
  values (key, p_idem, left(p_method, 10), left(p_path, 300), p_status, p_body)
  on conflict (key_id, idem) do nothing;
end;
$$;
revoke all on function public.api_idem_put(text, text, text, integer, jsonb) from public;
grant execute on function public.api_idem_put(text, text, text, integer, jsonb) to authenticated;
