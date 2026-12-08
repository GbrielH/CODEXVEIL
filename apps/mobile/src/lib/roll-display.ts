import { describeDiceRoll, type DiceRollResult } from '@codexveil/domain';
import { assimilacaoRollText, isAssimilacaoRoll } from '@codexveil/rpg-systems/assimilacao';
import { ordem2RollResult, ordem2RollText } from '@codexveil/rpg-systems/ordem2';

type Roll = Pick<DiceRollResult, 'dice' | 'modifier' | 'total' | 'mode' | 'expression'> & {
  label?: string | null;
};

/**
 * Texto dos dados de uma rolagem. Testes do Assimilação RPG (rótulo "Assimilação · …") mostram os
 * símbolos de cada dado em vez dos números; os demais sistemas seguem com a descrição numérica.
 */
export function describeRoll(roll: Roll): string {
  if (isAssimilacaoRoll(roll.label)) return assimilacaoRollText(roll.dice);
  // Ordem Paranormal 2: 3 maiores depois do dado de pavor, como na ficha.
  const ordem = ordem2RollResult(roll);
  return ordem ? ordem2RollText(ordem) : describeDiceRoll(roll);
}

/** Destaque da rolagem: o total, ou "✦" nos testes do Assimilação (a soma não tem sentido lá). */
export function rollHeadline(roll: Roll): string {
  if (isAssimilacaoRoll(roll.label)) return '✦';
  return String(ordem2RollResult(roll)?.total ?? roll.total);
}
