/**
 * Edinhos (eurodólares): toda entrada e saída deixa descrição, valor e saldo no histórico.
 * A ficha só leva a descrição (`moneyNote`); quem grava a linha, na mesma transação, é o banco
 * (`private.characters_log_money`). Mudança sem descrição também ganha linha, com o aviso.
 */
import type { CyberpunkSheet } from './sheet';

export const CP_MONEY_TEXT_MAX = 200;
export const CP_MONEY_MAX = 10_000_000;
/** Chave dos edinhos no histórico de moedas (`character_money_log.resource_key`). */
export const CP_MONEY_KEY = 'eb';
export const CP_MONEY_TEXT_REQUIRED = 'Escreva do que é este valor (ex.: "Pagamento do trabalho").';

type MoneySheet = Pick<CyberpunkSheet, 'money' | 'moneyNote'>;
const eb = (value: number) => `${value.toLocaleString('pt-BR')}eb`;

/**
 * Anota o que mudou no dinheiro entre `before` e `after` (compra, terapia, placa…). Dentro de
 * `api.update`, `before` é a ficha atual e `after` a já cobrada. Valor igual, nada a anotar.
 */
export function logMoneyChange<T extends MoneySheet>(
  before: Pick<MoneySheet, 'money'>,
  after: T,
  note: { text: string },
): T {
  const { moneyNote: _old, ...rest } = after;
  const amount = after.money - before.money;
  const text = note.text.trim().slice(0, CP_MONEY_TEXT_MAX);
  return (amount && text ? { ...rest, moneyNote: { text, amount } } : rest) as T;
}

/** Ficha depois de gravada: a descrição já está no histórico e não vale para a próxima mudança. */
export function withoutMoneyNote<T extends MoneySheet>(sheet: T): T {
  if (!('moneyNote' in sheet)) return sheet;
  const { moneyNote: _saved, ...rest } = sheet;
  return rest as T;
}

export type MoneyMove<T> =
  | { ok: true; sheet: T }
  | { ok: false; reason: 'sem_descricao' | 'valor_invalido' | 'sem_saldo'; message: string };

/**
 * Entrada (valor positivo) ou saída (negativo) escrita à mão. Sem descrição não grava, e o saldo só
 * fica negativo com `allowDebt`, depois do aviso na tela.
 */
export function moveMoney<T extends MoneySheet>(
  sheet: T,
  amount: number,
  text: string,
  options: { allowDebt?: boolean } = {},
): MoneyMove<T> {
  if (!text.trim()) return { ok: false, reason: 'sem_descricao', message: CP_MONEY_TEXT_REQUIRED };
  if (!Number.isInteger(amount) || !amount || Math.abs(amount) > CP_MONEY_MAX)
    return {
      ok: false,
      reason: 'valor_invalido',
      message: `Use um valor inteiro de 1 a ${eb(CP_MONEY_MAX)}.`,
    };
  const money = sheet.money + amount;
  if (amount < 0 && money < 0 && !options.allowDebt)
    return {
      ok: false,
      reason: 'sem_saldo',
      message: `O saldo é ${eb(sheet.money)} e ficaria negativo: ${eb(money)}.`,
    };
  return { ok: true, sheet: logMoneyChange(sheet, { ...sheet, money }, { text }) };
}

/**
 * A ficha do banco difere da que estava aberta só no dinheiro e na Humanidade? Então a mudança que a
 * pessoa fez pode ser refeita por cima; com itens trocados de lugar, a linha poderia ser outra.
 */
export function onlyNumbersMoved(open: CyberpunkSheet, stored: CyberpunkSheet): boolean {
  const rest = (sheet: CyberpunkSheet) => {
    const { money: _money, moneyNote: _note, humanity: _humanity, cyberware, ...other } = sheet;
    const sorted = Object.entries(other).sort(([a], [b]) => (a < b ? -1 : 1));
    return JSON.stringify([
      sorted,
      cyberware.map(({ humanityLost: _lost, humanityDice: _dice, ...piece }) => piece),
    ]);
  };
  return rest(open) === rest(stored);
}
