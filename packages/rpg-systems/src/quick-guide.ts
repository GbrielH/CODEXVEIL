/**
 * Formato do Guia do sistema: cartões de consulta para tirar dúvida no meio da sessão, sem abrir o
 * livro. Cada sistema escreve os seus em `<sistema>/quick-guide.ts`, com palavras nossas e números
 * conferidos no livro importado. São regras do sistema, não da campanha: nada que seja só do mestre
 * (encontros, segredos) entra aqui. O site, o app e o Tomo leem do mesmo lugar.
 */

/** Assuntos do índice, na ordem em que aparecem. */
export const GUIDE_SECTIONS = ['testes', 'combate', 'recursos', 'especial'] as const;
export type GuideSection = (typeof GUIDE_SECTIONS)[number];
export const guideSectionLabels: Record<GuideSection, string> = {
  testes: 'Testes',
  combate: 'Combate',
  recursos: 'Recursos e recuperação',
  especial: 'Só deste sistema',
};

export type GuideBlock =
  | { type: 'texto'; text: string }
  /** Os números que importam na mesa, em destaque. `value` é curto ("10 + Des", "1d20"). */
  | { type: 'numeros'; title?: string; items: readonly { value: string; label: string }[] }
  | { type: 'lista'; title?: string; items: readonly string[] }
  | { type: 'passos'; title?: string; items: readonly string[] }
  | {
      type: 'tabela';
      title: string;
      head: readonly string[];
      rows: readonly (readonly string[])[];
      note?: string;
    }
  | { type: 'dica'; text: string };

export interface GuideCard {
  key: string;
  section: GuideSection;
  title: string;
  /** Uma frase: quando abrir este cartão. */
  summary: string;
  /** Palavras que a busca também aceita. */
  tags: string;
  blocks: readonly GuideBlock[];
}

export interface QuickGuide {
  /** De onde os números foram conferidos ("Tormenta20 — Edição Jogo do Ano"). */
  source: string;
  /** Exemplos de busca, separados por vírgula. */
  examples: string;
  cards: readonly GuideCard[];
}

/** Texto corrido de um cartão (busca e Tomo). */
export function guideCardText(card: GuideCard): string {
  const lines = card.blocks.map((block) => {
    switch (block.type) {
      case 'texto':
      case 'dica':
        return block.text;
      case 'numeros':
        return `${block.title ? `${block.title}: ` : ''}${block.items
          .map((item) => `${item.label}: ${item.value}`)
          .join('; ')}.`;
      case 'lista':
      case 'passos':
        return `${block.title ? `${block.title}: ` : ''}${block.items.join(' ')}`;
      case 'tabela':
        return `${block.title} [${block.head.join(' | ')}]: ${block.rows
          .map((row) => row.join(' | '))
          .join('; ')}.${block.note ? ` ${block.note}` : ''}`;
    }
  });
  return `${card.title}. ${card.summary}\n${lines.join('\n')}`;
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR');

/**
 * Cartões que falam de tudo o que foi digitado, em qualquer ordem e sem acento. Quem tem a palavra
 * no título ou nos apelidos vem antes de quem só a cita no meio do texto.
 */
export function searchGuide(cards: readonly GuideCard[], query: string): readonly GuideCard[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return cards;
  const found = cards.filter((card) => {
    const text = plain(`${guideCardText(card)} ${card.tags}`);
    return words.every((word) => text.includes(word));
  });
  const direct = (card: GuideCard) => {
    const text = plain(`${card.title} ${card.tags}`);
    return words.every((word) => text.includes(word)) ? 0 : 1;
  };
  return [...found].sort((a, b) => direct(a) - direct(b));
}
