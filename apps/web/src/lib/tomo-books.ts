import { searchBookEntries, type CampaignDetail, type CodexveilClient } from '@codexveil/database';
import { bookKindLabel, campaignBookPacks, loadBookReader, ownReadyBookPacks } from '@/lib/books';

/** Tamanho de cada trecho e do conjunto: o bastante para responder sem encher a pergunta. */
const PASSAGE_CHARS = 1800;
const TOTAL_CHARS = 9000;

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Texto de uma entrada, sem chaves internas. Para o jogador, sem os números de Humanidade. */
export function passageText(data: unknown, isGm: boolean): string {
  const lines: string[] = [];
  const walk = (value: unknown, label: string) => {
    if (!isGm && /humanity|humanidade/i.test(label)) return;
    if (typeof value === 'string' || typeof value === 'number') {
      const text = String(value).trim();
      if (text) lines.push(label ? `${label}: ${text}` : text);
    } else if (Array.isArray(value)) value.forEach((item) => walk(item, label));
    else if (value && typeof value === 'object')
      for (const [key, item] of Object.entries(value)) {
        if (['key', 'id', 'image', 'images', 'page'].includes(key)) continue;
        // No implante, `dice` é o dado da perda de Humanidade: some junto com ela.
        if (!isGm && key === 'dice' && 'humanity' in value) continue;
        walk(item, ['text', 'body', 'name', 'title', 'blocks'].includes(key) ? '' : key);
      }
  };
  walk(data, '');
  return lines.join('\n');
}

/** O pedaço do texto em volta da parte que mais fala da pergunta. */
export function bestWindow(text: string, question: string, size = PASSAGE_CHARS): string {
  if (text.length <= size) return text;
  const words = [...new Set(plain(question).match(/[a-z0-9]{4,}/g) ?? [])].map((word) =>
    word.slice(0, 6),
  );
  const flat = plain(text);
  let best = 0;
  let bestScore = -1;
  for (let start = 0; start < text.length; start += Math.floor(size / 3)) {
    const window = flat.slice(start, start + size);
    const score = words.reduce((sum, word) => sum + Math.min(3, window.split(word).length - 1), 0);
    if (score > bestScore) {
      best = start;
      bestScore = score;
    }
  }
  return `${best ? '…' : ''}${text.slice(best, best + size).trim()}…`;
}

/**
 * Trechos dos livros importados que respondem à pergunta. Só entram livros que a pessoa já pode
 * abrir no leitor (os liberados na campanha, ou os dela), e os capítulos do mestre ficam de fora
 * para o jogador. Falhou? O Tomo responde com a base e o que sabe.
 */
export async function tomoBookPassages(
  client: CodexveilClient,
  scope: {
    userId: string;
    campaign: CampaignDetail | null;
    systemId: string | null | undefined;
    question: string;
  },
): Promise<string> {
  const { campaign, userId, question } = scope;
  if (!scope.systemId) return '';
  try {
    const packs = campaign
      ? await campaignBookPacks(client, campaign)
      : (await ownReadyBookPacks(client, userId)).filter(
          (pack) => pack.systemId === scope.systemId,
        );
    const isGm = campaign?.role === 'gm';
    const found = await Promise.all(
      packs.slice(0, 6).map(async (pack) => {
        const reader = await loadBookReader(client, pack.id, {
          userId,
          ...(campaign ? { campaign } : {}),
        });
        if (!reader) return [];
        const rows = await searchBookEntries(client, [pack.id], reader.kinds, question);
        return rows.map(
          (row) =>
            `[${pack.name} · ${bookKindLabel(pack.systemId, row.kind, 'one')} · ${row.name}]\n${bestWindow(passageText(row.data, isGm), question)}`,
        );
      }),
    );
    // Um de cada livro por vez, para um livro grande não calar os outros.
    const passages: string[] = [];
    for (let index = 0; index < 6; index += 1)
      for (const list of found) if (list[index]) passages.push(list[index]!);
    let used = 0;
    const kept = passages.filter((passage) => (used += passage.length) <= TOTAL_CHARS);
    if (!kept.length) return '';
    return `Trechos dos livros importados que a pessoa pode ler (use para responder e cite o livro e o título; não copie parágrafos inteiros, explique com palavras simples):\n\n${kept.join('\n\n')}`;
  } catch (error) {
    console.error('[tomo] livros', error instanceof Error ? error.message : 'erro');
    return '';
  }
}
