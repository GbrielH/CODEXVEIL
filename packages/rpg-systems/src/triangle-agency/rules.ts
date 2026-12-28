import type { TriangleAgencySheet, TriangleQuality } from './sheet';

export const TRIANGLE_DICE_COUNT = 6;
export const TRIANGLE_TARGET = 3;

export interface TriangleRoll {
  dice: readonly number[];
  rawThrees: number;
  adjustedThrees: number;
  finalThrees: number;
  assurancesSpent: number;
  burnout: number;
  success: boolean;
  transcendence: boolean;
  stability: boolean;
  chaos: number;
}

export function qualityBurnout(sheet: TriangleAgencySheet, quality: TriangleQuality): number {
  return (
    (sheet.qualityAssurances.current[quality] === 0 ? 1 : 0) + sheet.additionalBurnout[quality]
  );
}

/** Resolve a jogada depois que o jogador decide quantas GQs transformarão dados em 3. */
export function resolveTriangleRoll(
  dice: readonly number[],
  assurancesSpent = 0,
  burnout = 0,
): TriangleRoll {
  if (
    dice.length !== TRIANGLE_DICE_COUNT ||
    dice.some((die) => !Number.isInteger(die) || die < 1 || die > 4)
  )
    throw new Error('Uma jogada de Triangle Agency precisa ter exatamente 6d4.');
  const rawThrees = dice.filter((die) => die === TRIANGLE_TARGET).length;
  const spent = Math.max(0, Math.min(assurancesSpent, TRIANGLE_DICE_COUNT - rawThrees));
  const adjustedThrees = rawThrees + spent;
  const appliedBurnout = Math.max(0, Math.trunc(burnout));
  // Triscendência (Manual do Agente de Campo, p. 36): exatamente três 3s ANTES de qualquer ajuste.
  // O teste é bem-sucedido e não gera Caos, mesmo com Burnout (que é um ajuste); GQs não a criam.
  const transcendence = rawThrees === 3;
  const finalThrees = transcendence ? 3 : Math.max(0, adjustedThrees - appliedBurnout);
  // Três 3s formados com GQs não são Triscendência, mas não geram Caos (Guia rápido, p. 39).
  const stability = finalThrees === 3;
  return {
    dice: [...dice],
    rawThrees,
    adjustedThrees,
    finalThrees,
    assurancesSpent: spent,
    burnout: appliedBurnout,
    success: transcendence || finalThrees > 0,
    transcendence,
    stability,
    // Caos (p. 33 e 35): cada dado sem 3 gera 1 e cada Burnout gera mais 1, mesmo sem 3 para
    // queimar. Por isso uma jogada pode passar de 6 (seis Burnouts numa falha geram 12).
    chaos: stability ? 0 : TRIANGLE_DICE_COUNT - adjustedThrees + appliedBurnout,
  };
}

/** De onde veio o Caos da jogada, para a ficha explicar o número. */
export function triangleChaosExplanation(roll: TriangleRoll): string {
  if (roll.transcendence) return 'Triscendência: nenhum Caos.';
  if (roll.stability) return 'Três 3s: nenhum Caos.';
  const withoutThree = TRIANGLE_DICE_COUNT - roll.adjustedThrees;
  const parts = [`${withoutThree} ${withoutThree === 1 ? 'dado' : 'dados'} sem 3`];
  if (roll.burnout) parts.push(`${roll.burnout} de Burnout`);
  return `${parts.join(' + ')} = ${roll.chaos} Caos nesta jogada (vai para a Reserva de Caos do mestre).`;
}

/** Tempo da carreira inteira de um Agente (Manual, p. 123). */
export const TRIANGLE_TIME_TOTAL = 30;

/** Tempo já gasto (caixas marcadas nos três medidores) e o que ainda resta. */
export function triangleTimeSpent(sheet: TriangleAgencySheet): number {
  return sheet.time.anomaly + sheet.time.reality + sheet.time.competency;
}
export function triangleTimeRemaining(sheet: TriangleAgencySheet): number {
  return Math.max(0, TRIANGLE_TIME_TOTAL - triangleTimeSpent(sheet));
}

export function rollTriangleDice(
  random: (sides: number) => number = (sides) => 1 + Math.floor(Math.random() * sides),
): number[] {
  return Array.from({ length: TRIANGLE_DICE_COUNT }, () => random(4));
}

export interface AssuranceSpend {
  sheet: TriangleAgencySheet;
  spent: number;
}

export function spendQualityAssurances(
  sheet: TriangleAgencySheet,
  quality: TriangleQuality,
  requested: number,
): AssuranceSpend {
  const spent = Math.max(
    0,
    Math.min(Math.trunc(requested), sheet.qualityAssurances.current[quality]),
  );
  return {
    sheet: {
      ...sheet,
      qualityAssurances: {
        ...sheet.qualityAssurances,
        current: {
          ...sheet.qualityAssurances.current,
          [quality]: sheet.qualityAssurances.current[quality] - spent,
        },
      },
    },
    spent,
  };
}

export function rechargeQualityAssurances(sheet: TriangleAgencySheet): TriangleAgencySheet {
  return {
    ...sheet,
    qualityAssurances: {
      ...sheet.qualityAssurances,
      current: { ...sheet.qualityAssurances.maximum },
    },
  };
}

/**
 * Gasta 1 de Tempo (entre missões): marca a primeira caixa vazia do medidor escolhido e rasura a
 * última caixa vazia dos outros dois (Manual, p. 123). Sem Tempo restante, nada muda.
 */
const unavailableKey = {
  anomaly: 'unavailableAnomaly',
  reality: 'unavailableReality',
  competency: 'unavailableCompetency',
} as const;

type TimeTrack = keyof typeof unavailableKey;

export function triangleTimeRequirement(sheet: TriangleAgencySheet, track: TimeTrack): string {
  if (triangleTimeRemaining(sheet) <= 0) return 'Sem Tempo restante';
  if (sheet.time[track] + sheet.time[unavailableKey[track]] >= TRIANGLE_TIME_TOTAL)
    return 'Medidor sem caixas disponíveis';
  return '';
}

export function spendTime(sheet: TriangleAgencySheet, track: TimeTrack): TriangleAgencySheet {
  if (triangleTimeRequirement(sheet, track)) return sheet;
  const other = (['anomaly', 'reality', 'competency'] as const).filter((entry) => entry !== track);
  const first = other[0]!;
  const second = other[1]!;
  return {
    ...sheet,
    time: {
      ...sheet.time,
      [track]: Math.min(30, sheet.time[track] + 1),
      [unavailableKey[first]]: Math.min(
        TRIANGLE_TIME_TOTAL - sheet.time[first],
        sheet.time[unavailableKey[first]] + 1,
      ),
      [unavailableKey[second]]: Math.min(
        TRIANGLE_TIME_TOTAL - sheet.time[second],
        sheet.time[unavailableKey[second]] + 1,
      ),
    },
  };
}

export function conflictWinner(totals: readonly number[]): number | null {
  if (totals.length < 2) return null;
  const highest = Math.max(...totals);
  if (highest < 6 || totals.filter((value) => value === highest).length !== 1) return null;
  return totals.indexOf(highest);
}

export function creationIssues(sheet: TriangleAgencySheet): string[] {
  const issues: string[] = [];
  if (!sheet.arc.anomaly) issues.push('Selecione a Anomalia.');
  if (!sheet.arc.reality) issues.push('Selecione a Realidade.');
  if (!sheet.arc.competency) issues.push('Selecione a Competência.');
  if (sheet.anomalousAbilities.length !== 3) issues.push('Registre as 3 Habilidades Anômalas.');
  if (sheet.relationships.length !== 3) issues.push('Registre os 3 Relacionamentos.');
  const maxima = Object.values(sheet.qualityAssurances.maximum);
  const selected = maxima.filter((value) => value > 0);
  if (selected.length !== 3 || maxima.reduce((sum, value) => sum + value, 0) !== 9)
    issues.push('Distribua 9 Garantias de Qualidade entre exatamente 3 Qualidades.');
  return issues;
}
