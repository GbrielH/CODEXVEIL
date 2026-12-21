/**
 * Assistentes de página única (Ordem 2, O Som das Seis, Triangle Agency): em que etapa se resolve
 * cada pendência. Tocar na pendência leva até lá, no site e no app.
 */
export type SinglePageSystem = 'ordem2' | 'som-das-seis' | 'triangle-agency';

/** Etapa do nome e das perguntas do mestre: iguais nos três. */
export const STEP_NAME = 'nome';
export const STEP_QUESTIONS = 'perguntas';

/** A primeira expressão que casa vence: as mais específicas vêm antes. */
const STEPS: Record<SinglePageSystem, readonly (readonly [RegExp, string])[]> = {
  ordem2: [
    [/PV e PD/, 'vitais'],
    [/perfil|vocação/i, 'identidade'],
  ],
  'som-das-seis': [
    [/montaria/i, 'montaria'],
    [/de PV/, 'pv'],
    [/Antecedente/, 'antecedentes'],
    [/atributo/i, 'atributos'],
    [/habilidade|manobra|escolhida duas vezes/i, 'habilidades'],
    [/Tormento/, 'tormento'],
    [/compras/i, 'equipamento'],
  ],
  'triangle-agency': [
    [/Habilidades Anômalas/, 'habilidades'],
    [/a Anomalia/, 'anomalia'],
    [/Realidade/, 'realidade'],
    [/Competência/, 'competencia'],
    [/Relacionamentos/, 'relacionamentos'],
    [/Garantias/, 'garantias'],
  ],
};

/** Etapa onde a pendência se resolve; sem regra conhecida, o começo da ficha. */
export function creationIssueStep(system: SinglePageSystem, issue: string): string {
  return STEPS[system].find(([pattern]) => pattern.test(issue))?.[1] ?? STEP_NAME;
}

export interface PendingItem {
  text: string;
  step: string;
}

/** Tudo o que falta para criar, com a etapa de cada coisa (inclui o nome e as perguntas da mesa). */
export function pendingItems(
  system: SinglePageSystem,
  input: { issues: readonly string[]; nameMissing?: string | false; answersMissing?: boolean },
): PendingItem[] {
  return [
    ...(input.nameMissing ? [{ text: input.nameMissing, step: STEP_NAME }] : []),
    ...input.issues.map((text) => ({ text, step: creationIssueStep(system, text) })),
    ...(input.answersMissing
      ? [{ text: 'Responda a todas as perguntas do mestre.', step: STEP_QUESTIONS }]
      : []),
  ];
}
