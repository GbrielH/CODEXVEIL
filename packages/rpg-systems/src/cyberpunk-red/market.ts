/**
 * Loja de cromo: o que barra ou avisa ANTES de gastar (duplicado, base faltando, espaço, cirurgia,
 * cyberpsicose) e a busca tolerante do catálogo. Os números de cirurgia saem do livro importado
 * (p. 111 e 227); os limites de cópias são leitura do Codexveil, documentada em
 * `docs/CYBERPUNK_RED.md`.
 */
import type { CpBook } from './books/pack';
import { acquireItem, type CpCartLine, type CpCatalogItem } from './creation';
import {
  currentEmp,
  cyberwareBase,
  cyberwareIssues,
  isCyberpsycho,
  isSidedCyberware,
} from './rules';
import type { CpCyberware, CyberpunkSheet } from './sheet';

// --- Cirurgia (p. 111 e 227) -----------------------------------------------------------------------

export type CpInstallPlace = 'loja' | 'clinica' | 'hospital';
/**
 * Onde se instala. A instalação já está no preço da peça (inclusive na criação). O DV e o preço
 * "por fora" valem para instalar uma peça que você já tem ou para remover uma (mesmo DV, 4 horas).
 */
export const CP_INSTALL_PLACES: Record<
  CpInstallPlace,
  { label: string; where: string; dv: number; ownCost: number }
> = {
  loja: {
    label: 'Loja',
    where: 'em qualquer shopping ou loja de biomod, como furar a orelha',
    dv: 13,
    ownCost: 100,
  },
  clinica: {
    label: 'Clínica',
    where: 'numa clínica, com um Medtech de verdade',
    dv: 15,
    ownCost: 500,
  },
  hospital: {
    label: 'Hospital',
    where: 'cirurgia grande, num hospital completo',
    dv: 17,
    ownCost: 1000,
  },
};

/** Uma linha sobre a instalação da peça, para o aviso antes da compra. */
export function installNote(item: Pick<CpBook['cyberware'][number], 'data'>): string {
  const place = item.data.install;
  if (!place) return 'Chipware: encaixa no soquete com uma Ação, sem cirurgia.';
  const info = CP_INSTALL_PLACES[place];
  return `Instalação: ${info.label} (${info.where}). A cirurgia já está incluída no preço.`;
}

/** Aviso antes de remover uma peça: quem faz, o DV, o tempo e o que vai no lugar. */
export function removalNote(
  piece: Pick<CpCyberware, 'key'>,
  book: CpBook,
): { text: string; limb: boolean } {
  const place = book.cyberware.find((item) => item.key === piece.key)?.data.install ?? '';
  const limb = isSidedCyberware(piece.key);
  if (!place) return { text: 'Chipware sai do soquete com uma Ação, sem cirurgia.', limb };
  const info = CP_INSTALL_PLACES[place];
  return {
    limb,
    text: [
      `Tirar sem estragar exige um Medtech: Cirurgia DV${info.dv}, 4 horas; se falhar, a peça se perde.`,
      `Instalar de novo uma peça que você já tem custa ${info.ownCost.toLocaleString('pt-BR')}eb no hospital.`,
      limb
        ? 'No lugar, o hospital põe um membro clonado do seu próprio tecido (já incluso na visita) ou uma prótese médica simples, sem espaços e sem custo para a mente. Guardar um membro clonado de reserva custa 50eb.'
        : '',
    ]
      .filter(Boolean)
      .join(' '),
  };
}

// --- Checagem da compra ----------------------------------------------------------------------------

/** Peças que se pode ter várias (o resto, sem base, só faz sentido uma vez). */
const MANY = new Set([
  'tatuagem-luminosa',
  'soquete-para-chipware',
  'chip-de-habilidade',
  'chip-de-memoria',
  'bolso-subdermico',
  'coldre-oculto',
]);
/** Até duas: um por lado do corpo (braços com o Encaixe de Ombro Artificial: quatro). */
const TWO = new Set([
  'cyberbraco',
  'cyberperna',
  'cyberolho',
  'mao-padrao',
  'pe-padrao',
  'enxerto-muscular-e-malha-ossea',
]);
const SPEEDWARE = ['kerenzikov', 'sandevistan'];

export interface CpChromeCheck {
  /** Motivo do bloqueio (o botão de comprar fica desligado). */
  blocked: string | null;
  /** Peça que precisa ser instalada antes (para levar o jogador até ela na loja). */
  needs: { key: string; name: string } | null;
  /** Quantas desta peça já estão no corpo. */
  installed: number;
  /** O que o aviso de confirmação mostra, já agrupado. */
  lines: string[];
  /** Personagem em cyberpsicose ou com EMP 0: o mestre pode confirmar mesmo assim. */
  danger: string | null;
}

const nameOf = (book: CpBook, key: string) =>
  key === 'limb'
    ? 'um Cyberbraço ou Cyberperna'
    : (book.cyberware.find((item) => item.key === key)?.name ?? key);

/**
 * O que acontece se esta peça for comprada agora. `gm` libera a compra em cyberpsicose (com aviso);
 * para o jogador ela fica barrada, em linguagem de história, sem número de Humanidade.
 */
export function chromePurchaseCheck(
  sheet: CyberpunkSheet,
  book: CpBook,
  line: Pick<CpCartLine, 'key' | 'detail'>,
  options: { gm?: boolean } = {},
): CpChromeCheck | null {
  const item = book.cyberware.find((entry) => entry.key === line.key);
  if (!item) return null;
  const installed = sheet.cyberware.filter((piece) => piece.key === item.key).length;
  const result: CpChromeCheck = { blocked: null, needs: null, installed, lines: [], danger: null };
  const block = (text: string, needs: CpChromeCheck['needs'] = null) => ({
    ...result,
    blocked: text,
    needs,
  });

  // Mente no limite: o jogador não compra; o mestre pode, sabendo do risco.
  const broken = isCyberpsycho(sheet.humanity.current) || currentEmp(sheet.humanity.current) <= 0;
  if (broken) {
    if (!options.gm)
      return block(
        'Sua mente não aguenta mais metal: o corpo rejeita qualquer implante novo. O caminho de volta é tirar cromo e fazer terapia — fale com o mestre.',
      );
    result.danger =
      'Este personagem está com EMP 0 ou em cyberpsicose. Instalar mais cromo afunda a Humanidade; o caminho de volta é remover implantes e terapia extrema.';
  }

  // Duplicados.
  const speed = SPEEDWARE.find(
    (key) => key !== item.key && sheet.cyberware.some((p) => p.key === key),
  );
  if (SPEEDWARE.includes(item.key) && (speed || installed))
    return block(
      `Só uma peça de speedware por vez, e você já tem ${nameOf(book, speed ?? item.key)}.`,
    );
  const base = cyberwareBase(item);
  const pair = isSidedCyberware(item.key) && line.detail === 'par';
  const adding = item.data.paired || pair ? 2 : 1;
  if (!base) {
    const shoulders = sheet.cyberware.some((p) => p.key === 'encaixe-de-ombro-artificial');
    const max = MANY.has(item.key)
      ? Infinity
      : TWO.has(item.key)
        ? item.key === 'cyberbraco' && shoulders
          ? 4
          : 2
        : 1;
    if (installed + adding > max)
      return block(
        max === 1
          ? `${item.name} já está instalado. Uma segunda peça não soma nada.`
          : `${item.name}: o corpo só tem lugar para ${max}, e você já tem ${installed}.`,
      );
    if (isSidedCyberware(item.key) && (line.detail === 'esquerdo' || line.detail === 'direito')) {
      const taken = sheet.cyberware.some((p) => p.key === item.key && p.side === line.detail);
      if (taken) return block(`O lado ${line.detail} já tem ${item.name}. Escolha o outro lado.`);
    }
  }

  // Base e espaço.
  if (base) {
    const hosts = sheet.cyberware.filter((piece) =>
      base === 'limb' ? ['cyberbraco', 'cyberperna'].includes(piece.key) : piece.key === base,
    );
    const needsKey = base === 'limb' ? 'cyberbraco' : base;
    if (!hosts.length && !(item.data.flesh && base !== 'link-neural'))
      return block(
        `${item.name} é instalado em ${nameOf(book, base)}. Instale ${nameOf(book, base)} antes.`,
        { key: needsKey, name: nameOf(book, needsKey) },
      );
    if (item.data.paired && hosts.length < 2)
      return block(
        `${item.name} vai em par, um em cada lado: precisa de dois ${nameOf(book, base)}.`,
        { key: needsKey, name: nameOf(book, needsKey) },
      );
  }

  // Simula a instalação e vê o que muda.
  const before = new Set(cyberwareIssues(sheet));
  const after = acquireItem(sheet, book, { kind: 'cp_cyberware', quantity: 1, ...line });
  const added = after.cyberware.slice(sheet.cyberware.length);
  const fresh = cyberwareIssues(after).filter((issue) => !before.has(issue));
  const stray = base ? added.find((piece) => !piece.host && !piece.flesh) : undefined;
  if (stray) {
    const host = sheet.cyberware.find((piece) =>
      base === 'limb' ? ['cyberbraco', 'cyberperna'].includes(piece.key) : piece.key === base,
    );
    const chip = base === 'soquete-para-chipware';
    return block(
      chip
        ? 'Cada Soquete para Chipware guarda um chip, e os seus estão ocupados. Instale outro soquete (ele vai no Link Neural).'
        : `Sem espaço livre: ${host?.name ?? nameOf(book, base)} já está cheio. Tire uma opção dele ou instale outro.`,
      chip ? { key: 'soquete-para-chipware', name: nameOf(book, 'soquete-para-chipware') } : null,
    );
  }
  if (fresh.length) return block(fresh.join(' '));

  // O que o aviso mostra.
  const hosts = new Map<string, CpCyberware>();
  for (const piece of added) {
    const host = after.cyberware.find((entry) => entry.id === piece.host);
    if (host) hosts.set(host.id, host);
  }
  for (const host of hosts.values()) {
    const used = after.cyberware
      .filter((piece) => piece.host === host.id)
      .reduce((total, piece) => total + piece.uses, 0);
    const side = host.side ? ` (${host.side})` : '';
    result.lines.push(
      host.gives
        ? `Vai no ${host.name}${side}: ocupa ${item.data.uses} espaço${item.data.uses === 1 ? '' : 's'}; ficam ${used} de ${host.gives} ocupados.`
        : `Vai no ${host.name}${side}.`,
    );
  }
  if (item.data.gives)
    result.lines.push(`Abre ${item.data.gives} espaços para opções (${item.name}).`);
  const linked = after.cyberware.filter(
    (piece) =>
      sheet.cyberware.some((old) => old.id === piece.id && !old.host) &&
      piece.host &&
      added.some((add) => add.id === piece.host),
  );
  if (linked.length)
    result.lines.push(
      `Liga as opções que estavam esperando esta base: ${linked.map((p) => p.name).join(', ')}.`,
    );
  if (pair) result.lines.push('Par: um de cada lado, preço dobrado.');
  result.lines.push(installNote(item));
  return result;
}

// --- Busca tolerante -------------------------------------------------------------------------------

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
/** Tira o plural simples ("olhos" → "olho", "botoes" → "botao", "lasers" → "laser"). */
const stem = (word: string) =>
  word.length <= 3
    ? word
    : /(oes|aes)$/.test(word)
      ? `${word.slice(0, -3)}ao`
      : /[rlz]es$/.test(word)
        ? word.slice(0, -2)
        : word.endsWith('s')
          ? word.slice(0, -1)
          : word;
/** Palavras que o jogador usa para o mesmo grupo de itens. */
const SYNONYMS: Record<string, string[]> = {
  olho: ['cyberolho', 'cyberoptica', 'optico', 'optica'],
  ouvido: ['cyberaudio', 'audio'],
  orelha: ['cyberaudio', 'audio'],
  braco: ['cyberbraco', 'cybermembro'],
  perna: ['cyberperna', 'cybermembro'],
  mao: ['cyberbraco', 'mao'],
  cerebro: ['neural', 'neuralware'],
  chip: ['chipware', 'soquete', 'chip'],
  celular: ['agente'],
  telefone: ['agente'],
  colete: ['armadura', 'blindagem'],
  capacete: ['armadura'],
  protecao: ['armadura', 'blindagem', 'subdermica'],
  bala: ['municao'],
  pistola: ['arma de uma mao', 'pistola'],
  rifle: ['fuzil', 'arma de ombro'],
  faca: ['arma branca', 'lamina'],
  espada: ['arma branca', 'lamina'],
  roupa: ['moda', 'roupa'],
  borg: ['borgware'],
  cromo: ['cyberware'],
};

/** O item bate com a busca? Ignora acento e plural, procura em nome, grupo e descrição. */
export function catalogMatches(
  item: Pick<CpCatalogItem, 'name' | 'groupLabel' | 'text' | 'facts'>,
  query: string,
): boolean {
  const words = plain(query).split(/\s+/).filter(Boolean).map(stem);
  if (!words.length) return true;
  const name = plain(`${item.name} ${item.groupLabel}`);
  const all = `${name} ${plain(item.facts)} ${plain(item.text)}`;
  return words.every((word) => {
    const options = [word, ...(SYNONYMS[word] ?? [])];
    return options.some((option) => (option.length < 4 ? name : all).includes(option));
  });
}

/** Rótulo de onde a peça fica: implante no corpo ou item avulso (bolso, aparelho). */
export const catalogKindLabel = (item: Pick<CpCatalogItem, 'kind'>): string =>
  item.kind === 'cp_cyberware'
    ? 'Implante'
    : item.kind === 'cp_program'
      ? 'Programa'
      : 'Item avulso';
