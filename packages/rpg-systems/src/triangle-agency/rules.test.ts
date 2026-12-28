import { describe, expect, it } from 'vitest';
import { createDefaultTriangleAgencySheet } from './sheet';
import {
  conflictWinner,
  creationIssues,
  qualityBurnout,
  rechargeQualityAssurances,
  resolveTriangleRoll,
  spendQualityAssurances,
  spendTime,
  TRIANGLE_TIME_TOTAL,
  triangleChaosExplanation,
  triangleTimeRemaining,
  triangleTimeRequirement,
  triangleTimeSpent,
} from './rules';

describe('Triangle Agency', () => {
  it('resolve sucesso, Caos e Triscendência com 6d4', () => {
    expect(resolveTriangleRoll([3, 3, 3, 1, 2, 4])).toMatchObject({
      success: true,
      transcendence: true,
      stability: true,
      chaos: 0,
    });
    expect(resolveTriangleRoll([3, 1, 2, 4, 1, 2])).toMatchObject({
      success: true,
      chaos: 5,
    });
    expect(resolveTriangleRoll([1, 1, 2, 2, 4, 4], 0, 2)).toMatchObject({
      success: false,
      chaos: 8,
    });
  });

  it('aplica GQs antes do Burnout e preserva a Estabilidade em três 3s finais', () => {
    expect(resolveTriangleRoll([3, 3, 1, 1, 2, 4], 2, 1)).toMatchObject({
      adjustedThrees: 4,
      finalThrees: 3,
      stability: true,
      chaos: 0,
    });
  });

  it('gasta, detecta Burnout e recarrega Garantias de Qualidade', () => {
    const base = createDefaultTriangleAgencySheet();
    base.qualityAssurances.maximum.atencao = 3;
    base.qualityAssurances.current.atencao = 2;
    const spent = spendQualityAssurances(base, 'atencao', 9);
    expect(spent.spent).toBe(2);
    expect(qualityBurnout(spent.sheet, 'atencao')).toBe(1);
    expect(rechargeQualityAssurances(spent.sheet).qualityAssurances.current.atencao).toBe(3);
  });

  it('encerra conflito somente com 6+ e liderança isolada', () => {
    expect(conflictWinner([6, 5])).toBe(0);
    expect(conflictWinner([6, 6])).toBeNull();
    expect(conflictWinner([5, 2])).toBeNull();
  });

  it('valida o ARC e as 9 GQs de integração sem impor regras de outro sistema', () => {
    const sheet = createDefaultTriangleAgencySheet();
    expect(creationIssues(sheet)).toContain('Selecione a Anomalia.');
    sheet.arc = { anomaly: 'Sussurro', reality: 'Cuidador', competency: 'RP', competencyTitle: '' };
    sheet.anomalousAbilities = [
      { name: 'A', quality: 'atencao', notes: '' },
      { name: 'B', quality: 'empatia', notes: '' },
      { name: 'C', quality: 'presenca', notes: '' },
    ];
    sheet.relationships = ['A', 'B', 'C'].map((name) => ({
      name,
      description: '',
      connection: 0,
      bonus: '',
    }));
    sheet.qualityAssurances.maximum.atencao = 3;
    sheet.qualityAssurances.maximum.empatia = 3;
    sheet.qualityAssurances.maximum.presenca = 3;
    expect(creationIssues(sheet)).toEqual([]);
  });
});

describe('Triangle Agency: regras conferidas no livro importado (Manual do Agente de Campo)', () => {
  it('Caos da jogada pode passar de 6 com Burnout (p. 35 e 39)', () => {
    // 6 dados sem 3 + 2 de Burnout: falha com 8 de Caos, como o exemplo do livro.
    const roll = resolveTriangleRoll([1, 1, 2, 2, 4, 4], 0, 2);
    expect(roll).toMatchObject({ success: false, chaos: 8 });
    expect(triangleChaosExplanation(roll)).toBe(
      '6 dados sem 3 + 2 de Burnout = 8 Caos nesta jogada (vai para a Reserva de Caos do mestre).',
    );
    // Seis Burnouts numa falha geram doze de Caos (Guia rápido, p. 39).
    expect(resolveTriangleRoll([1, 1, 2, 2, 4, 4], 0, 6).chaos).toBe(12);
  });

  it('Triscendência vale antes dos ajustes: com Burnout continua sucesso e sem Caos (p. 36)', () => {
    const roll = resolveTriangleRoll([3, 3, 3, 1, 2, 4], 0, 3);
    expect(roll).toMatchObject({ transcendence: true, success: true, chaos: 0, finalThrees: 3 });
  });

  it('três 3s formados com GQs não são Triscendência, mas não geram Caos (p. 39)', () => {
    const roll = resolveTriangleRoll([3, 3, 1, 1, 2, 4], 1, 0);
    expect(roll).toMatchObject({ transcendence: false, stability: true, chaos: 0 });
  });

  it('não marca nem rasura uma caixa já ocupada', () => {
    const sheet = createDefaultTriangleAgencySheet();
    sheet.time.anomaly = 5;
    sheet.time.unavailableAnomaly = 25;
    expect(triangleTimeRemaining(sheet)).toBe(25);
    expect(triangleTimeRequirement(sheet, 'anomaly')).toBe('Medidor sem caixas disponíveis');
    expect(spendTime(sheet, 'anomaly')).toBe(sheet);
    expect(triangleTimeRequirement(sheet, 'reality')).toBe('');
    const next = spendTime(sheet, 'reality');
    expect(next.time.reality).toBe(1);
    expect(next.time.unavailableAnomaly).toBe(25);
  });

  it('Tempo: 30 na carreira; marca um medidor e rasura os outros dois; não passa de 30 (p. 123)', () => {
    let sheet = createDefaultTriangleAgencySheet();
    sheet = spendTime(sheet, 'competency');
    expect(sheet.time).toMatchObject({
      competency: 1,
      unavailableAnomaly: 1,
      unavailableReality: 1,
    });
    expect(triangleTimeRemaining(sheet)).toBe(29);
    for (let index = 0; index < 40; index += 1) sheet = spendTime(sheet, 'reality');
    expect(triangleTimeSpent(sheet)).toBe(TRIANGLE_TIME_TOTAL);
    expect(triangleTimeRemaining(sheet)).toBe(0);
    expect(spendTime(sheet, 'anomaly')).toBe(sheet);
  });
});
