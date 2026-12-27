/**
 * Cliente mínimo no formato do supabase-js sobre o PGlite: as consultas reais de
 * `src/queries/book*.ts` rodam com as migrações e o RLS de verdade, sem rede. Cobre só o que elas
 * usam. O conteúdo dos arquivos fica em memória, mas cada acesso passa pelas policies de
 * `storage.objects`.
 */
import type { CodexveilClient } from '../../src/client';
import type { TestDatabase, TestUser } from './pglite';

interface Result {
  data: unknown;
  error: unknown;
}

const files = new Map<string, ArrayBuffer>();

const encode = (value: unknown) =>
  value !== null && typeof value === 'object' ? JSON.stringify(value) : value;

class Query implements PromiseLike<Result> {
  private params: unknown[] = [];
  private where: string[] = [];
  private sort: string[] = [];
  private action: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private columns: string | null = null;
  private tail = '';
  private expected: 'one' | 'maybe' | null = null;
  private rows: Record<string, unknown>[] = [];

  private readonly table: string;
  private readonly run: (sql: string, params: unknown[]) => Promise<Result>;

  constructor(table: string, run: (sql: string, params: unknown[]) => Promise<Result>) {
    this.table = table;
    this.run = run;
  }

  private bind(value: unknown): string {
    return `$${this.params.push(encode(value))}`;
  }

  select(columns: string) {
    this.columns = columns
      .replace(
        'book_packs(name)',
        `(select jsonb_build_object('name', p.name) from public.book_packs p where p.id = pack_id) as book_packs`,
      )
      .replace(
        'book_entry_counts(kind, total)',
        `(select coalesce(jsonb_agg(jsonb_build_object('kind', c.kind, 'total', c.total)), '[]')
            from public.book_entry_counts c where c.pack_id = book_packs.id) as book_entry_counts`,
      );
    return this;
  }
  insert(value: Record<string, unknown> | Record<string, unknown>[]) {
    this.action = 'insert';
    this.rows = Array.isArray(value) ? value : [value];
    return this;
  }
  update(value: Record<string, unknown>) {
    this.action = 'update';
    this.rows = [value];
    return this;
  }
  delete() {
    this.action = 'delete';
    return this;
  }
  eq(column: string, value: unknown) {
    // `data->gadget->>uses` do PostgREST vira `data->'gadget'->>'uses'` no SQL.
    const path = column.replace(/(->>?)(\w+)/g, "$1'$2'");
    this.where.push(`${path} = ${this.bind(value)}`);
    return this;
  }
  is(column: string, _value: null) {
    this.where.push(`${column} is null`);
    return this;
  }
  in(column: string, values: unknown[]) {
    const list = values.map((value) => this.bind(value)).join(', ');
    this.where.push(list ? `${column} in (${list})` : 'false');
    return this;
  }
  order(column: string, options?: { ascending?: boolean }) {
    this.sort.push(`${column}${options?.ascending === false ? ' desc' : ''}`);
    return this;
  }
  range(first: number, last: number) {
    this.tail = ` limit ${last - first + 1} offset ${first}`;
    return this;
  }
  limit(count: number) {
    this.tail = ` limit ${count}`;
    return this;
  }
  single() {
    this.expected = 'one';
    return this;
  }
  maybeSingle() {
    this.expected = 'maybe';
    return this;
  }

  private sql(): string {
    const filter = this.where.length ? ` where ${this.where.join(' and ')}` : '';
    const returning = this.columns ? ` returning ${this.columns}` : '';
    if (this.action === 'delete') return `delete from public.${this.table}${filter}${returning}`;
    if (this.action === 'update') {
      const changes = Object.entries(this.rows[0] ?? {}).filter(([, value]) => value !== undefined);
      const list = changes.map(([key, value]) => `${key} = ${this.bind(value)}`).join(', ');
      return `update public.${this.table} set ${list}${filter}${returning}`;
    }
    if (this.action === 'insert') {
      const keys = Object.keys(this.rows[0] ?? {});
      const values = this.rows.map(
        (row) => `(${keys.map((key) => this.bind(row[key])).join(', ')})`,
      );
      return `insert into public.${this.table} (${keys.join(', ')}) values ${values.join(', ')}${returning}`;
    }
    const sort = this.sort.length ? ` order by ${this.sort.join(', ')}` : '';
    return `select ${this.columns ?? '*'} from public.${this.table}${filter}${sort}${this.tail}`;
  }

  private async execute(): Promise<Result> {
    const result = await this.run(this.sql(), this.params);
    if (result.error || !this.expected) return result;
    const rows = result.data as unknown[];
    if (rows.length > 1 || (this.expected === 'one' && rows.length === 0))
      return { data: null, error: { code: 'PGRST116', message: 'Quantidade de linhas.' } };
    return { data: rows[0] ?? null, error: null };
  }

  then<A = Result, B = never>(
    resolve?: ((value: Result) => A | PromiseLike<A>) | null,
    reject?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): Promise<A | B> {
    return this.execute().then(resolve, reject);
  }
}

export function testClient(db: TestDatabase, user: TestUser): CodexveilClient {
  const run = async (sql: string, params: unknown[]): Promise<Result> => {
    try {
      return { data: await db.as(user, (s) => s.query(sql, params)), error: null };
    } catch (error) {
      return { data: null, error };
    }
  };

  const rpc = async (name: string, args: Record<string, unknown> = {}): Promise<Result> => {
    const keys = Object.keys(args);
    const list = keys.map((key, index) => `${key} => $${index + 1}`).join(', ');
    const { data, error } = await run(
      `select public.${name}(${list}) as value`,
      keys.map((key) => encode(args[key])),
    );
    return { data: (data as { value: unknown }[] | null)?.[0]?.value ?? null, error };
  };

  const bucket = (id: string) => ({
    async upload(path: string, bytes: ArrayBuffer) {
      const result = await run(
        `insert into storage.objects (bucket_id, name, owner_id) values ($1, $2, $3)`,
        [id, path, user.id],
      );
      if (!result.error) files.set(`${id}/${path}`, bytes);
      return result;
    },
    async remove(paths: string[]) {
      const result = await run(
        `delete from storage.objects where bucket_id = $1
           and name in (select jsonb_array_elements_text($2::jsonb)) returning name`,
        [id, JSON.stringify(paths)],
      );
      for (const row of (result.data ?? []) as { name: string }[])
        files.delete(`${id}/${row.name}`);
      return result;
    },
    async createSignedUrl(path: string, _seconds: number) {
      const { data, error } = await run(
        `select name from storage.objects where bucket_id = $1 and name = $2`,
        [id, path],
      );
      const bytes = files.get(`${id}/${path}`);
      if (error || (data as unknown[]).length === 0 || !bytes)
        return { data: null, error: error ?? { code: '42501', message: 'Object not found' } };
      const body = Buffer.from(bytes).toString('base64');
      return { data: { signedUrl: `data:application/json;base64,${body}` }, error: null };
    },
  });

  return {
    from: (table: string) => new Query(table, run),
    rpc,
    storage: { from: bucket },
  } as unknown as CodexveilClient;
}
