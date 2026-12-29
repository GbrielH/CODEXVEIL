/**
 * Humanidade em números, só para o mestre: cada parcela da máxima com a origem, o que a terapia
 * devolve e o ajuste à mão. O jogador nunca recebe nada daqui (`docs/CYBERPUNK_RED.md`).
 */
import { humanityMax, humanityMaxByBook } from './rules';
import type { CyberpunkSheet } from './sheet';

export interface HumanityPart {
  key: string;
  label: string;
  value: number;
  /** De onde vem a parcela, em uma frase. */
  source: string;
}

/** Parcelas da máxima pelo livro, na ordem da conta. Peça que não custou Humanidade não entra. */
export function humanityParts(sheet: CyberpunkSheet): HumanityPart[] {
  const parts: HumanityPart[] = [
    {
      key: 'emp',
      label: `Empatia (EMP) ${sheet.stats.emp} × 10`,
      value: sheet.stats.emp * 10,
      source: 'Atributo da ficha: cada ponto de EMP vale 10 de Humanidade.',
    },
  ];
  if (sheet.vessel?.humanityBonus)
    parts.push({
      key: 'corpo',
      label: `Corpo projetado: ${sheet.vessel.name}`,
      value: sheet.vessel.humanityBonus,
      source: 'Bônus que você deu ao transferir o corpo.',
    });
  for (const piece of sheet.cyberware) {
    if (piece.humanityLost <= 0) continue;
    const borg = piece.group === 'borgware';
    parts.push({
      key: piece.id,
      label: piece.name,
      value: borg ? -4 : -2,
      source: `${borg ? 'Borgware instalado: teto −4.' : 'Implante instalado: teto −2.'} Na instalação custou ${piece.humanityLost} da atual.`,
    });
  }
  if (sheet.humanity.permanentLoss)
    parts.push({
      key: 'permanente',
      label: 'Perda permanente',
      value: -sheet.humanity.permanentLoss,
      source: 'Tirada à mão pelo mestre (o motivo está no registro).',
    });
  return parts;
}

export interface HumanityAccount {
  parts: HumanityPart[];
  /** Implantes que não custaram Humanidade: não baixam o teto. */
  free: string[];
  /** Resultado da conta do livro. */
  book: number;
  /** A que vale agora. */
  max: number;
  manual: boolean;
  /** De onde veio o número que vale. */
  origin: string;
  current: number;
  /** O que a terapia ainda devolve, até o teto de agora. */
  therapy: number;
  /** O que ela não devolve com os implantes no corpo (diferença até EMP × 10). */
  locked: number;
}

export function humanityAccount(sheet: CyberpunkSheet): HumanityAccount {
  const book = humanityMaxByBook(sheet);
  const max = humanityMax(sheet);
  const manual = typeof sheet.humanity.maxOverride === 'number';
  const current = Math.min(sheet.humanity.current, max);
  return {
    parts: humanityParts(sheet),
    free: sheet.cyberware.filter((piece) => piece.humanityLost <= 0).map((piece) => piece.name),
    book,
    max,
    manual,
    origin: manual
      ? `Definida à mão por você. Pela conta do livro seria ${book}. Implantes novos não mudam este número enquanto ele valer.`
      : 'Calculada pela regra do livro, com as parcelas acima.',
    current,
    therapy: max - current,
    locked: Math.max(0, sheet.stats.emp * 10 + (sheet.vessel?.humanityBonus ?? 0) - max),
  };
}

export const CP_THERAPY_GM_HELP =
  'A terapia padrão devolve 2d6 e a extrema 4d6, e as duas param no teto. O que cada implante tirou do teto só volta removendo a peça.';

export interface HumanityChange {
  current?: number;
  /** Número: máxima manual. `null`: volta ao cálculo do livro. */
  max?: number | null;
  /** `true`: devolve toda a perda permanente. */
  clearPermanent?: boolean;
}

/**
 * Ajuste à mão do mestre, sempre com motivo (vai para o registro). Sem motivo, ou sem mudança, volta
 * a mesma ficha. A atual nunca passa da máxima.
 */
export function gmSetHumanity(
  sheet: CyberpunkSheet,
  change: HumanityChange,
  reason: string,
  at: string = new Date().toISOString(),
): CyberpunkSheet {
  const why = reason.trim();
  if (!why) return sheet;
  const { humanity } = sheet;
  const maxOverride =
    change.max === undefined
      ? (humanity.maxOverride ?? null)
      : change.max === null
        ? null
        : Math.max(0, Math.min(200, Math.trunc(change.max)));
  const permanentLoss = change.clearPermanent ? 0 : humanity.permanentLoss;
  const draft: CyberpunkSheet = { ...sheet, humanity: { ...humanity, maxOverride, permanentLoss } };
  const before = humanityMax(sheet);
  const max = humanityMax(draft);
  const current = Math.max(-200, Math.min(max, Math.trunc(change.current ?? humanity.current)));
  const notes: string[] = [];
  if (current !== humanity.current) notes.push(`atual ${humanity.current} → ${current}`);
  if (maxOverride !== (humanity.maxOverride ?? null))
    notes.push(
      maxOverride === null
        ? `máxima ${before} → ${max} (cálculo do livro)`
        : `máxima ${before} → ${max} (definida à mão)`,
    );
  if (permanentLoss !== humanity.permanentLoss)
    notes.push(`perda permanente de ${humanity.permanentLoss} devolvida`);
  if (!notes.length) return sheet;
  return {
    ...draft,
    humanity: {
      ...draft.humanity,
      current,
      log: [{ at, text: `${notes.join('; ')} · ${why}`.slice(0, 300) }, ...humanity.log].slice(
        0,
        40,
      ),
    },
  };
}
