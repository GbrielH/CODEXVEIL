import type { CodexveilClient } from './client';

/**
 * Quando o mestre oculta algo, o RLS tira a linha do jogador e o Realtime não manda evento nenhum:
 * a tela aberta continuaria mostrando o que foi escondido. Este vigia lê só os ids de tempos em
 * tempos e avisa quando um que estava à vista sumiu.
 */
export type HiddenRowsWatch =
  | { table: 'campaign_handouts'; column: 'campaign_id'; value: string }
  | { table: 'creatures' | 'campaign_items'; column: 'campaign_id'; value: string }
  | { table: 'session_blocks'; column: 'campaign_id' | 'session_id'; value: string };

export const HIDDEN_ROWS_INTERVAL_MS = 10_000;

export function watchHiddenRows(
  client: CodexveilClient,
  target: HiddenRowsWatch,
  options: { onHidden: () => void; isActive?: () => boolean; intervalMs?: number },
): () => void {
  let seen: Set<string> | null = null;
  let stopped = false;
  let reading = false;
  const read = async () => {
    if (reading || !(options.isActive?.() ?? true)) return;
    reading = true;
    try {
      const { data, error } =
        target.table === 'session_blocks'
          ? await client.from(target.table).select('id').eq(target.column, target.value)
          : await client.from(target.table).select('id').eq(target.column, target.value);
      // Falha de rede não é linha escondida: tenta de novo na próxima volta.
      if (stopped || error) return;
      const now = new Set(data.map((row) => row.id));
      const hidden = seen !== null && [...seen].some((id) => !now.has(id));
      // A Biblioteca também acompanha novas liberações, sem depender da publicação Realtime.
      const added =
        seen !== null &&
        (target.table === 'creatures' || target.table === 'campaign_items') &&
        now.size > seen.size;
      seen = now;
      if (hidden || added) options.onHidden();
    } catch {
      // Idem.
    } finally {
      reading = false;
    }
  };
  void read();
  const timer = setInterval(() => void read(), options.intervalMs ?? HIDDEN_ROWS_INTERVAL_MS);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
