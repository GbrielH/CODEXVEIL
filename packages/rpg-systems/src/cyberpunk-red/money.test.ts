import { describe, expect, it } from 'vitest';
import { logMoneyChange, moveMoney, onlyNumbersMoved, withoutMoneyNote } from './money';
import { createDefaultCyberpunkSheet } from './sheet';

const sheet = { ...createDefaultCyberpunkSheet(), money: 500 };

describe('edinhos', () => {
  it('a descrição vai junto com o valor que mudou, e não sobra para a próxima', () => {
    const bought = logMoneyChange(sheet, { ...sheet, money: 450 }, { text: ' Compra: Sword ' });
    expect(bought.moneyNote).toEqual({ text: 'Compra: Sword', amount: -50 });
    expect(withoutMoneyNote(bought)).toEqual({ ...sheet, money: 450 });
    expect(logMoneyChange(bought, bought, { text: 'Nada' })).not.toHaveProperty('moneyNote');
  });

  it('exige descrição e valor inteiro', () => {
    expect(moveMoney(sheet, 10, '  ')).toMatchObject({ ok: false, reason: 'sem_descricao' });
    for (const amount of [0, 1.5, Number.NaN, 10_000_001])
      expect(moveMoney(sheet, amount, 'x')).toMatchObject({ ok: false, reason: 'valor_invalido' });
  });

  it('não deixa o saldo negativo sem aviso aceito', () => {
    expect(moveMoney(sheet, -501, 'Multa')).toMatchObject({ ok: false, reason: 'sem_saldo' });
    const debt = moveMoney(sheet, -501, 'Multa', { allowDebt: true });
    expect(debt).toMatchObject({ ok: true, sheet: { money: -1 } });
    // Quem já deve pode receber sem aviso.
    expect(moveMoney({ ...sheet, money: -100 }, 50, 'Bico')).toMatchObject({ ok: true });
  });

  it('refaz por cima só quando o banco mudou apenas dinheiro e Humanidade', () => {
    const paid = { ...sheet, money: 900, humanity: { ...sheet.humanity, current: 12 } };
    expect(onlyNumbersMoved(sheet, paid)).toBe(true);
    expect(onlyNumbersMoved(sheet, { ...paid, stats: { ...sheet.stats, body: 8 } })).toBe(false);
  });
});
