/**
 * Loja de cromo: o que barra ou avisa ANTES de gastar (duplicado, base faltando, espaço, cirurgia,
 * cyberpsicose) e a busca tolerante do catálogo. Os números de cirurgia saem do livro importado
 * (p. 111 e 227); os limites de cópias são leitura do Codexveil, documentada em
 * `docs/CYBERPUNK_RED.md`.
 */
import type { CpBook } from './books/pack';
import {
  acquireItem,
  buildCpCatalog,
  CP_DECK_ITEM,
  parseSideDetail,
  purchaseDetail,
  type CpCartLine,
  type CpCatalogItem,
} from './creation';
import { CP_MARKET_ALIASES } from './market-aliases';
import { CP_CHROME_EFFECTS, CP_MEDICAL_HELP, canBeMedical, isMedical } from './effects';
import { catalogGroupHelp, vehicleShopFacts } from './help';
import {
  currentEmp,
  cyberwareBase,
  cyberwareIssues,
  cyberwareLimb,
  freeSide,
  hostBase,
  isCyberpsycho,
  isHostFor,
  isMeatLimbPiece,
  isSidedCyberware,
  limbSideLabel,
  pieceLimb,
  pieceSide,
  pieceSideLabel,
  removeCyberware,
  slotsOf,
  slotUseLabel,
  slotsUsed,
  type CpSide,
} from './rules';
import type { CpCyberware, CpQuality, CyberpunkSheet } from './sheet';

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
  /** Já existe uma igual ali: só passa com confirmação explícita, com este texto. */
  duplicate: string | null;
  /** O que o aviso de confirmação mostra, já agrupado. */
  lines: string[];
  /** Personagem em cyberpsicose ou com EMP 0: o mestre pode confirmar mesmo assim. */
  danger: string | null;
}

/** "no braço direito", "na perna esquerda". */
const inPart = (label: string) => `${label.startsWith('perna') ? 'na' : 'no'} ${label}`;

const nameOf = (book: CpBook, key: string) =>
  key === 'limb'
    ? 'um Cyberbraço ou Cyberperna'
    : (book.cyberware.find((item) => item.key === key)?.name ?? key);

/**
 * O que acontece se esta peça for comprada agora. `gm` libera a compra em cyberpsicose (com aviso);
 * para o jogador ela fica barrada, em linguagem de história, sem número de Humanidade.
 */
export function chromePurchaseCheck(
  owned: CyberpunkSheet,
  book: CpBook,
  line: Pick<CpCartLine, 'key' | 'detail' | 'host' | 'grade'>,
  options: { gm?: boolean } = {},
): CpChromeCheck | null {
  const item = book.cyberware.find((entry) => entry.key === line.key);
  if (!item) return null;
  if (line.grade === 'medica') return medicalCheck(owned, item, line);
  // A peça comum entra no lugar da prótese médica daquele lado: a troca já vem no mesmo preço.
  const replaced = replacedMedical(owned, item.key, line.detail);
  const sheet = replaced.reduce((current, piece) => removeCyberware(current, piece.id), owned);
  const installed = sheet.cyberware.filter((piece) => piece.key === item.key).length;
  const result: CpChromeCheck = {
    blocked: null,
    needs: null,
    installed,
    duplicate: null,
    lines: [],
    danger: null,
  };
  const block = (text: string, needs: CpChromeCheck['needs'] = null) => ({
    ...result,
    blocked: text,
    needs,
  });

  if (replaced.length)
    result.lines.push(
      `Entra no lugar da prótese de classe médica (${replaced.map((piece) => pieceSideLabel(owned, piece) || piece.name).join(' e ')}).`,
    );
  // Comprada por um espaço: a peça escolhida tem de aceitar esta opção e ter lugar.
  if (line.host) {
    const host = sheet.cyberware.find((piece) => piece.id === line.host);
    if (!host || !isHostFor(host, hostBase(item)))
      return block(
        host && isMedical(host)
          ? `${host.name} de classe médica não aceita opções. Troque pela peça comum, que custa Humanidade e abre espaços.`
          : `${item.name} não cabe nesta peça.`,
      );
    const free = slotsOf(sheet, host) - slotsUsed(sheet, host.id);
    if (slotsOf(sheet, host) && item.data.uses > free)
      return block(
        `Sem espaço livre: ${item.name} ocupa ${item.data.uses} e ${host.name} tem ${free}. Tire uma opção antes.`,
      );
  }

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
  const limb = cyberwareLimb({ key: item.key, ...item.data });
  const where = parseSideDetail(line.detail);
  const pair = limb !== '' && where.pair;
  const adding = item.data.paired || pair ? 2 : 1;
  const sides: CpSide[] = pair ? ['direito', 'esquerdo'] : where.side ? [where.side] : [];
  const partOf = (side: CpSide) => limbSideLabel(limb === 'limb' ? where.limb : limb, side);
  /** Cópias desta peça que já estão naquele lado (nas coberturas, também no mesmo membro). */
  const sameAt = (side: CpSide) =>
    sheet.cyberware.filter(
      (piece) =>
        piece.key === item.key &&
        pieceSide(sheet, piece) === side &&
        (!where.limb || pieceLimb(sheet, piece) === where.limb),
    ).length;
  const isLimb = isSidedCyberware(item.key);
  if (isLimb || !limb) {
    if (!base) {
      const shoulders = sheet.cyberware.some((p) => p.key === 'encaixe-de-ombro-artificial');
      const arms = item.key === 'cyberbraco' && shoulders;
      const max = MANY.has(item.key) ? Infinity : arms ? 4 : TWO.has(item.key) ? 2 : 1;
      if (installed + adding > max)
        return block(
          max === 1
            ? `${item.name} já está instalado. Uma segunda peça não soma nada.`
            : `${item.name}: o corpo só tem lugar para ${max}, e você já tem ${installed}.`,
        );
      const full = sides.find((side) => sameAt(side) >= (arms ? 2 : 1));
      if (full) return block(`O lado ${full} já tem ${item.name}. Escolha o outro lado.`);
    } else if (installed && !item.data.paired && !MANY.has(item.key))
      result.duplicate = `Você já tem ${item.name} instalado. Outra peça igual custa de novo e ocupa mais espaço.`;
  } else if (!item.data.paired) {
    // Opção de braço, perna ou olho: tem de caber naquele lado, e repetir ali nunca passa calado.
    const hostKeys =
      base === 'limb'
        ? where.limb
          ? [where.limb]
          : ['cyberbraco', 'cyberperna']
        : [isSidedCyberware(base) ? base : limb];
    const hostsAt = (side: CpSide) =>
      sheet.cyberware.filter(
        (piece) =>
          hostKeys.includes(piece.key) && !isMedical(piece) && (!piece.side || piece.side === side),
      );
    const medicalAt = (side: CpSide) =>
      sheet.cyberware.some(
        (piece) =>
          hostKeys.includes(piece.key) && isMedical(piece) && (!piece.side || piece.side === side),
      );
    for (const side of sides) {
      const hosts = hostsAt(side);
      const same = sameAt(side);
      if ((isSidedCyberware(base) || base === 'limb') && !hosts.length) {
        const needsKey = hostKeys[0]!;
        if (medicalAt(side))
          return block(
            `A prótese ${inPart(partOf(side))} é de classe médica e não aceita opções. Troque pela peça comum (${nameOf(book, needsKey)}), que custa Humanidade e abre espaços.`,
            { key: needsKey, name: nameOf(book, needsKey) },
          );
        return block(
          `${item.name} é instalado em ${nameOf(book, base === 'limb' ? needsKey : base)}, e você não tem um ${limb === 'limb' && !where.limb ? `no lado ${side}` : inPart(partOf(side))}. ${
            sheet.cyberware.some((piece) => hostKeys.includes(piece.key))
              ? 'Escolha o outro lado ou instale um neste antes.'
              : 'Instale um antes.'
          }`,
          { key: needsKey, name: nameOf(book, needsKey) },
        );
      }
      if (!base || base === 'link-neural') {
        const meat = !hosts.length;
        if (same && (meat || !isMeatLimbPiece({ key: item.key, ...item.data })))
          return block(`Você já tem ${item.name} ${inPart(partOf(side))}. Escolha o outro lado.`);
        const other =
          meat && isMeatLimbPiece({ key: item.key, ...item.data })
            ? sheet.cyberware.find(
                (piece) =>
                  isMeatLimbPiece(piece) &&
                  pieceLimb(sheet, piece) === limb &&
                  pieceSide(sheet, piece) === side,
              )
            : undefined;
        if (other)
          return block(
            `Um membro de carne só aceita uma peça destas, e ${partOf(side)} já tem ${other.name}. Escolha o outro lado ou instale ${nameOf(book, limb)} neste.`,
            { key: limb === 'limb' ? 'cyberbraco' : limb, name: nameOf(book, limb) },
          );
      }
      if (same)
        result.duplicate = `Você já tem ${item.name} ${inPart(partOf(side))}. Instalar outra igual no mesmo lugar custa de novo e ocupa mais espaço.`;
    }
    const elsewhere = [
      ...new Set(
        sheet.cyberware
          .filter((piece) => piece.key === item.key)
          .map((piece) => pieceSideLabel(sheet, piece)),
      ),
    ];
    const target = sides.map(partOf).join(' e ');
    if (elsewhere.some(Boolean) && target && !result.duplicate)
      result.lines.push(
        `Você já tem ${item.name} (${elsewhere.filter(Boolean).join(' e ')}); esta vai em outro lugar: ${target}.`,
      );
    if (elsewhere.includes(''))
      result.lines.push(
        `Uma peça ${item.name} da ficha está sem lado anotado. Anote o lado dela na aba Cromo para não repetir sem querer.`,
      );
  } else if (installed >= 2)
    return block(`${item.name} já está instalado nos dois lados. Outro par não soma nada.`);

  // Base e espaço.
  if (base) {
    const hosts = sheet.cyberware.filter((piece) => isHostFor(piece, base));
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
    const hosts = sheet.cyberware.filter((piece) => isHostFor(piece, base));
    const host = hosts.find((piece) => sides.length && piece.side === stray.side) ?? hosts[0];
    const chip = base === 'soquete-para-chipware';
    return block(
      chip
        ? 'Cada Soquete para Chipware guarda um chip, e os seus estão ocupados. Instale outro soquete (ele vai no Link Neural).'
        : `Sem espaço livre: ${host?.name ?? nameOf(book, base)}${host?.side && sides.length ? ` (${host.side})` : ''} já está cheio. Tire uma opção dele ou instale outro.`,
      chip ? { key: 'soquete-para-chipware', name: nameOf(book, 'soquete-para-chipware') } : null,
    );
  }
  if (fresh.length) return block(fresh.join(' '));
  // Garra e afins num lado que já é cyberbraço: gasta um espaço dele, não vira peça de carne.
  if (!base && limb && !isLimb && isMeatLimbPiece({ key: item.key, ...item.data })) {
    const lost = added.find(
      (piece) =>
        !piece.host &&
        sheet.cyberware.some((owned) => owned.key === limb && owned.side === piece.side),
    );
    if (lost)
      return block(
        `Sem espaço livre: ${nameOf(book, limb)} (${lost.side}) já está cheio. Tire uma opção dele ou escolha o outro lado.`,
      );
  }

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
      slotsOf(after, host)
        ? `Vai no ${host.name}${side}: ${slotUseLabel(item.data.uses)}; ficam ${used} de ${slotsOf(after, host)} ocupados.`
        : `Vai no ${host.name}${side}.`,
    );
  }
  for (const piece of added)
    if (limb && !isLimb && !hosts.has(piece.host))
      result.lines.push(`Vai no seu corpo: ${pieceSideLabel(after, piece)}.`);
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

const sidesOf = (sheet: CyberpunkSheet, key: string, detail?: string): CpSide[] => {
  const where = parseSideDetail(detail);
  if (where.pair) return ['direito', 'esquerdo'];
  const side = where.side || freeSide(sheet, key);
  return side ? [side] : [];
};
/** Próteses médicas que a peça comum substitui no lado escolhido. */
const replacedMedical = (sheet: CyberpunkSheet, key: string, detail?: string): CpCyberware[] =>
  canBeMedical(key)
    ? sheet.cyberware.filter(
        (piece) =>
          piece.key === key &&
          isMedical(piece) &&
          (!piece.side || sidesOf(sheet, key, detail).includes(piece.side)),
      )
    : [];

/** Prótese de classe médica: uma por parte perdida, sem preço, sem Humanidade e sem espaços. */
function medicalCheck(
  sheet: CyberpunkSheet,
  item: CpBook['cyberware'][number],
  line: Pick<CpCartLine, 'detail'>,
): CpChromeCheck {
  const installed = sheet.cyberware.filter((piece) => piece.key === item.key);
  const sides = sidesOf(sheet, item.key, line.detail);
  const full = !sides.length || installed.some((piece) => sides.includes(piece.side as CpSide));
  return {
    blocked: !canBeMedical(item.key)
      ? `${item.name} não existe em classe médica: só braço, perna, olho, mão e pé.`
      : full
        ? `${item.name} já está neste lado. Tire a peça de lá antes ou escolha o outro lado.`
        : null,
    needs: null,
    installed: installed.length,
    duplicate: null,
    lines: [
      CP_MEDICAL_HELP,
      'Sem preço à parte: a prótese faz parte do tratamento da lesão no hospital.',
    ],
    danger: null,
  };
}

/** Opções do livro que cabem numa peça instalada (vazio quando ela não tem espaços). */
export function optionsForHost(
  book: CpBook,
  sheet: CyberpunkSheet,
  id: string,
): CpBook['cyberware'][number][] {
  const host = sheet.cyberware.find((piece) => piece.id === id);
  if (!host) return [];
  return book.cyberware.filter((item) => isHostFor(host, hostBase(item)));
}
/** Escolha de lado de uma compra feita por um espaço: o lado (e o membro) da própria peça. */
export function detailForHost(
  sheet: CyberpunkSheet,
  book: CpBook,
  id: string,
  key: string,
): string | undefined {
  const host = sheet.cyberware.find((piece) => piece.id === id);
  const options = purchaseDetail(book, { kind: 'cp_cyberware', key })?.options ?? [];
  if (!host || !options.length) return undefined;
  return options.find((option) => {
    const where = parseSideDetail(option.value);
    return where.side === host.side && (!where.limb || where.limb === host.key);
  })?.value;
}

/** Escolha que já vem marcada na loja: o primeiro lado livre que serve, ou a primeira opção. */
export function suggestedDetail(
  sheet: CyberpunkSheet | null | undefined,
  book: CpBook,
  item: Pick<CpCartLine, 'kind' | 'key'>,
): string | undefined {
  const options = purchaseDetail(book, item)?.options.filter((option) => option.value !== 'par');
  if (!options?.length) return undefined;
  if (!sheet || item.kind !== 'cp_cyberware' || !parseSideDetail(options[0]!.value).side)
    return options[0]!.value;
  const checks = options.map((option) => ({
    value: option.value,
    check: chromePurchaseCheck(sheet, book, { key: item.key, detail: option.value }, { gm: true }),
  }));
  return (
    checks.find(({ check }) => check && !check.blocked && !check.duplicate) ??
    checks.find(({ check }) => check && !check.blocked) ??
    checks[0]!
  ).value;
}

/** Quantas cópias a mesma linha da compra aceita: cromo repetido passa pela checagem, uma a uma. */
export const maxLineQuantity = (line: Pick<CpCartLine, 'kind' | 'key'>): number =>
  line.kind !== 'cp_cyberware' || MANY.has(line.key) ? 99 : 1;

/** Título, aviso e botão da confirmação de compra de um implante (site e app). */
export function chromeConfirmCopy(
  name: string,
  check: CpChromeCheck | null,
): { title: string; warning: string; confirmLabel: string } {
  return {
    title: check?.duplicate ? `Instalar outra peça igual: ${name}?` : `Instalar ${name}?`,
    warning: [check?.duplicate, check?.danger].filter(Boolean).join(' '),
    confirmLabel: check?.duplicate
      ? 'Instalar outra igual'
      : check?.danger
        ? 'Instalar mesmo assim'
        : 'Instalar',
  };
}

// --- Efeitos mostrados antes da compra -------------------------------------------------------------

/** Usa apenas dados do catálogo. A perda de Humanidade fica fora do resumo público. */
export function purchaseEffects(
  book: CpBook,
  sheet: CyberpunkSheet,
  line: CpCartLine,
  quality: CpQuality = 'padrao',
): string[] {
  const item = buildCpCatalog(book).find(
    (entry) => entry.kind === line.kind && entry.key === line.key,
  );
  if (!item) return ['Item indisponível no catálogo.'];
  if (item.kind === 'cp_cyberware' && line.grade === 'medica') return [CP_MEDICAL_HELP];

  const gear =
    line.kind === 'cp_gear' ? book.gear.find((entry) => entry.key === line.key) : undefined;
  const data = gear?.data;
  const facts = [
    item.key === CP_DECK_ITEM ? '' : item.facts,
    item.skill ? `usa ${item.skill}` : '',
    ...(data?.type === 'vehicle' ? vehicleShopFacts(data) : []),
  ].filter(Boolean);
  const lines: string[] = [];
  if (line.quantity > 1) lines.push(`Quantidade na compra: ${line.quantity}.`);
  if (facts.length) lines.push(facts.join(' · '));

  if (data?.weapon) {
    if (quality === 'excelente') lines.push('Qualidade excelente dá +1 nos ataques.');
    if (quality === 'ruim') {
      lines.push('Má qualidade pode causar uma falha da arma ao tirar 1 natural.');
    }
  }

  if (data?.armor) {
    const slot = data.armor.hp
      ? 'shield'
      : line.detail === 'head' || line.detail === 'body'
        ? line.detail
        : sheet.armor.body
          ? 'head'
          : 'body';
    const equipped = sheet.armor[slot];
    if (equipped) {
      lines.push(`Você já usa ${equipped.name}. A nova peça fica no inventário.`);
    } else if (slot === 'shield') {
      lines.push('O escudo será equipado.');
    } else {
      const other = slot === 'head' ? sheet.armor.body : sheet.armor.head;
      const before = other?.penalty ?? 0;
      const after = Math.max(before, data.armor.penalty);
      lines.push(
        after > before
          ? `Ao vestir, REF, DEX e MOVE diminuem mais ${after - before}.`
          : 'A peça será vestida sem reduzir mais seus atributos.',
      );
    }
  }

  if (item.kind === 'cp_cyberware') {
    const effect = CP_CHROME_EFFECTS[item.key]?.text;
    if (effect) lines.push(effect);
  }
  const description = item.text.trim();
  if (description) lines.push(description);
  else if (!facts.length && !lines.length) {
    lines.push(catalogGroupHelp(item.group) || item.groupLabel);
    lines.push('O catálogo não informa outros efeitos ou restrições deste item.');
  }
  return [...new Set(lines)];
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
const SYNONYMS: Record<string, readonly string[]> = Object.assign(
  {},
  ...Object.values(CP_MARKET_ALIASES),
) as Record<string, readonly string[]>;

/**
 * Palavras que valem para uma palavra digitada: ela mesma e os apelidos (`market-aliases.ts`).
 * Quem ainda está digitando também acha ("aceler" já leva ao acelerador), a partir de 4 letras.
 */
const aliasesOf = (word: string): readonly string[] =>
  SYNONYMS[word] ??
  (word.length < 4
    ? []
    : Object.keys(SYNONYMS)
        .filter((alias) => alias.startsWith(word))
        .flatMap((alias) => SYNONYMS[alias]!));

/** O item bate com a busca? Ignora acento e plural, procura em nome, grupo e descrição. */
export function catalogMatches(
  item: Pick<CpCatalogItem, 'name' | 'groupLabel' | 'text' | 'facts'>,
  query: string,
): boolean {
  const words = plain(query).split(/\s+/).filter(Boolean).map(stem);
  if (!words.length) return true;
  const name = plain(`${item.name} ${item.groupLabel}`);
  const all = `${name} ${plain(item.facts)} ${plain(item.text)}`;
  // Palavra curta só vale no começo de uma palavra do nome ("dor" não é "Munição para Dormir").
  const starts = name.split(/[^a-z0-9]+/);
  // Apelido só olha nome e grupo: na descrição ele traria metade da loja.
  if (words.length > 1 && SYNONYMS[words.join(' ')]?.some((option) => name.includes(option)))
    return true;
  return words.every(
    (word) =>
      (word.length < 4
        ? starts.some((part) => (word.length < 3 ? part === word : part.startsWith(word)))
        : all.includes(word)) || aliasesOf(word).some((option) => name.includes(option)),
  );
}

/** Busca do mercado: quem bate pelo nome, grupo ou apelido vem antes de quem só cita no texto. */
export function searchCatalog(catalog: readonly CpCatalogItem[], query: string): CpCatalogItem[] {
  const found = catalog.filter((item) => catalogMatches(item, query));
  const direct = (item: CpCatalogItem) => catalogMatches({ ...item, text: '', facts: '' }, query);
  return [...found.filter(direct), ...found.filter((item) => !direct(item))];
}

/** Rótulo de onde a peça fica: implante no corpo ou item avulso (bolso, aparelho). */
export const catalogKindLabel = (item: Pick<CpCatalogItem, 'kind'>): string =>
  item.kind === 'cp_cyberware'
    ? 'Implante'
    : item.kind === 'cp_program'
      ? 'Programa'
      : 'Item avulso';
