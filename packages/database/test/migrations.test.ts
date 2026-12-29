import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TestDatabase, admin, listMigrationFiles } from './support/pglite';

let db: TestDatabase;

beforeAll(async () => {
  db = await TestDatabase.create();
});

afterAll(async () => {
  await db.close();
});

describe('migrações', () => {
  it('seguem a convenção de nomes com carimbo de data', () => {
    for (const file of listMigrationFiles()) {
      expect(file).toMatch(/^\d{14}_[a-z0-9_]+\.sql$/);
    }
  });

  it('habilitam RLS em todas as tabelas do esquema public', async () => {
    const tables = await db.as(admin, (s) =>
      s.query<{ relname: string; relrowsecurity: boolean }>(
        `select c.relname, c.relrowsecurity
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relkind = 'r'`,
      ),
    );
    expect(tables.length).toBeGreaterThan(15);
    for (const table of tables) {
      expect(table.relrowsecurity, `RLS desabilitado em ${table.relname}`).toBe(true);
    }
  });

  it('não concedem nenhum privilégio de tabela ao papel anon, exceto dados de referência', async () => {
    const grants = await db.as(admin, (s) =>
      s.query<{ table_name: string; privilege_type: string }>(
        `select table_name, privilege_type
         from information_schema.role_table_grants
         where grantee = 'anon' and table_schema = 'public'`,
      ),
    );
    expect(grants).toEqual([{ table_name: 'rpg_systems', privilege_type: 'SELECT' }]);
  });

  it('funções SECURITY DEFINER fixam o search_path', async () => {
    const unsafe = await db.as(admin, (s) =>
      s.query<{ proname: string }>(
        `select p.proname
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname in ('public', 'private')
           and p.prosecdef
           and not exists (
             select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%'
           )`,
      ),
    );
    expect(unsafe).toEqual([]);
  });

  it('nenhuma função pública é executável por anon (fora a porta da API do Muse)', async () => {
    const executable = await db.as(admin, (s) =>
      s.query<{ proname: string }>(
        `select p.proname
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
         order by p.proname`,
      ),
    );
    // API do Muse (docs/SECURITY.md): o site chama `api_key_begin` sem login (só a chave do Muse,
    // conferida por hash), e o PostgREST roda o gancho `api_pre_request` com o papel da requisição;
    // o gancho não pode ser `security definer` (troca de papel), então as duas funções que ele usa
    // também precisam de anon. `api_image_allowed` só responde sobre o bilhete do cabeçalho e serve
    // às políticas de imagem da API no Storage. Nenhuma delas entrega algo sem chave ou bilhete válido.
    expect(executable.map((row) => row.proname)).toEqual([
      'api_image_allowed',
      'api_key_begin',
      'api_pre_request',
      'api_scope_for',
      'api_ticket_owner',
    ]);
  });

  it('publicam no Realtime apenas as tabelas de estado de jogo', async () => {
    const published = await db.as(admin, (s) =>
      s.query<{ tablename: string }>(
        `select tablename from pg_publication_tables
         where pubname = 'supabase_realtime' order by tablename`,
      ),
    );
    expect(published.map((row) => row.tablename)).toEqual([
      'call_invites',
      'call_participants',
      'call_rooms',
      'campaign_boards',
      'campaign_cutscenes',
      'campaign_handouts',
      'campaign_members',
      'campaign_music',
      'campaign_turns',
      'card_decks',
      'character_conditions',
      'character_resources',
      'characters',
      'conflict_objectives',
      'dice_rolls',
      'encounter_combatants',
      'encounters',
      'map_tokens',
      'party_rooms',
      'sds_camps',
      'session_blocks',
      'session_entities',
      'session_maps',
      'sessions',
      'tavern_messages',
      'transcript_segments',
      'turn_actions',
    ]);
  });
});
