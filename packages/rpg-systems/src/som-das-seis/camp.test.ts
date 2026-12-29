import { describe, expect, it } from 'vitest';
import {
  CAMP_AREAS,
  CAMP_EMPTY,
  campEditAction,
  campEditError,
  campImage,
  campMaterial,
  campMissing,
  campProgress,
  campTrail,
  initialCamp,
} from './camp';

describe('acampamento de O Som das Seis', () => {
  it('começa com doze áreas independentes e oito fichas', () => {
    const first = initialCamp();
    expect(Object.keys(first).sort()).toEqual(CAMP_AREAS.map((node) => node.id).sort());
    expect(CAMP_AREAS).toHaveLength(12);
    expect(CAMP_AREAS.filter(campImage)).toHaveLength(8);
    for (const node of CAMP_AREAS) {
      const value = first[node.id];
      expect(value.text).toBe('');
      expect(value.done).toBe(false);
      expect(value.items.every((item) => item.have === 0)).toBe(true);
      expect(campEditError(value)).toBeNull();
    }
    first.horta.items.push(campMaterial('Teste'));
    expect(initialCamp().horta.items).toHaveLength(6);
  });

  it('preserva as quantidades e as três pistas do mestre', () => {
    const camp = initialCamp();
    expect(camp.curral.items.map((item) => item.need)).toEqual([6, 8, 2, 1, 1, 1, 1, 1]);
    expect(camp.deposito.items).toHaveLength(10);
    expect(camp.cerca.items).toHaveLength(8);
    expect(camp.cozinha.items[0]?.hint).toContain('bando inteiro');
    expect(camp.horta.items.at(-1)?.hint).toContain('mesmo na seca');
    expect(camp.poco.items.at(-1)?.hint).toContain('sem cansar o braço');
  });

  it('não libera reforma com uma lista vazia', () => {
    const camp = initialCamp();
    for (const value of [camp.mapas, camp.enfermaria, camp.vigia, camp.capela]) {
      expect(campProgress(value)).toMatchObject({ state: CAMP_EMPTY, canFinish: false });
    }
  });

  it('conta materiais completos e reconhece uma quantidade parcial', () => {
    const value = initialCamp().curral;
    value.items = value.items.map((item, index) => ({
      ...item,
      have: index === 0 ? 5 : item.need,
    }));
    expect(campProgress(value)).toMatchObject({
      count: '7 de 8',
      started: true,
      canFinish: false,
    });
    expect(campMissing({ ...campMaterial('Mourões', 6), have: 5 })).toBe('Falta 1');
    value.items = value.items.map((item) => ({ ...item, have: item.need }));
    expect(campProgress(value).canFinish).toBe(true);
    value.done = true;
    expect(campProgress(value)).toMatchObject({ state: 'Reformada', canFinish: false });
  });

  it('valida os limites, as quantidades e o estado da reforma', () => {
    const value = initialCamp().horta;
    expect(campEditError({ ...value, text: 'a'.repeat(1201) })).toBeTruthy();
    expect(campEditError({ ...value, items: [campMaterial(' ')] })).toBeTruthy();
    for (const need of [0, -1, 1.5, 1000, Number.NaN]) {
      expect(campEditError({ ...value, items: [campMaterial('Prego', need)] })).toBeTruthy();
    }
    expect(campEditError({ ...value, done: true })).toBeTruthy();
    expect(
      campEditError({ ...value, items: Array.from({ length: 25 }, () => campMaterial('A')) }),
    ).toBeTruthy();
  });

  it('envia a versão original e não altera o rascunho', () => {
    const draft = initialCamp().mapas;
    draft.version = 4;
    draft.items.push(campMaterial('  Papel  '));
    expect(campEditAction('mapas', draft)).toMatchObject({
      version: 4,
      items: [{ name: 'Papel' }],
    });
    expect(draft.items[0]?.name).toBe('  Papel  ');
  });

  it('liga todos os nós ao centro nas duas composições', () => {
    for (const node of CAMP_AREAS) {
      expect(campTrail(node, false)).toMatch(/^M 500 270 C/);
      expect(campTrail(node, true)).toMatch(/^M 160 297.6 C/);
      expect(campTrail(node, true)).not.toContain('NaN');
    }
  });
});
