import { describe, expect, it } from 'vitest';
import { t20AutomaticBonuses } from './bonuses';
import { computeT20Derived, t20HitPointsAfterConstitution, t20HitPointsFor } from './derived';
import { parseT20Sheet } from './sheet';

const power = (name: string) => ({ key: name, name, source: 'Poder geral' });

describe('bônus automáticos (T20)', () => {
  it('raça e poderes somam nas perícias, Defesa e deslocamento, com a origem', () => {
    const sheet = parseT20Sheet({
      identity: {
        race: 'Elfo',
        classes: [{ key: 'guerreiro', name: 'Guerreiro', level: 1 }],
        speed: 9,
      },
      powers: [power('Esquiva'), power('Atlético')],
    });
    const plain = computeT20Derived(
      parseT20Sheet({
        identity: { classes: [{ key: 'guerreiro', name: 'Guerreiro', level: 1 }], speed: 9 },
      }),
    );
    const derived = computeT20Derived(sheet);
    expect(derived.skills.percepcao.total - plain.skills.percepcao.total).toBe(2);
    expect(derived.skills.misticismo.total - plain.skills.misticismo.total).toBe(2);
    expect(derived.skills.reflexos.total - plain.skills.reflexos.total).toBe(2);
    expect(derived.defense - plain.defense).toBe(2);
    expect(derived.speed).toBe(12);
    expect(derived.automaticBonuses.map((bonus) => bonus.source)).toEqual([
      'Elfo: Sentidos Élficos',
      'Esquiva',
      'Atlético',
    ]);
  });

  it('escala com o nível, a classe e os poderes da Tormenta; respeita armadura pesada', () => {
    const barbaro = (level: number) =>
      t20AutomaticBonuses(
        parseT20Sheet({ identity: { classes: [{ key: 'barbaro', name: 'Bárbaro', level }] } }),
      );
    expect(barbaro(2)).toEqual([]);
    expect(barbaro(3)[0]?.effect.skills).toEqual({ percepcao: 1, reflexos: 1 });
    expect(barbaro(9)[0]?.effect.skills).toEqual({ percepcao: 2, reflexos: 2 });

    const tormenta = t20AutomaticBonuses(
      parseT20Sheet({ powers: [power('Carapaça'), power('Antenas'), power('Olhos Vermelhos')] }),
    );
    expect(tormenta.find((bonus) => bonus.source === 'Carapaça')?.effect.defense).toBe(2);

    const heavy = (useDexterity: boolean) =>
      t20AutomaticBonuses(
        parseT20Sheet({
          powers: [power('Pele de Ferro'), power('Encouraçado')],
          defense: { useDexterity },
        }),
      );
    expect(heavy(true).map((bonus) => bonus.source)).toEqual(['Pele de Ferro']);
    expect(heavy(false).map((bonus) => bonus.source)).toEqual(['Encouraçado']);
  });

  it('PV e PM por nível de poderes', () => {
    const sheet = parseT20Sheet({
      identity: { classes: [{ key: 'arcanista', name: 'Arcanista', level: 6 }] },
      powers: [power('Vitalidade'), power('Vontade de Ferro'), power('Poder Mágico')],
    });
    const derived = computeT20Derived(sheet);
    expect(derived.abilityHitPoints).toBe(6);
    expect(derived.abilityManaPoints).toBe(3 + 6);
  });

  it('Escamas Dracônicas somam +2 na Defesa; armadura pesada só tira a Destreza (auditoria 2026-12-08)', () => {
    // Golem Guerreiro 1, devoto de Kallyadranoch, com Brunea (pesada, +5) e escudo leve (+1).
    const golem = (useDexterity: boolean) =>
      computeT20Derived(
        parseT20Sheet({
          identity: {
            race: 'Golem',
            classes: [{ key: 'guerreiro', name: 'Guerreiro', level: 1 }],
            speed: 6,
          },
          attributes: { des: 2 },
          defense: { armor: 5, shield: 1, useDexterity },
          powers: [power('Escamas Dracônicas')],
        }),
      );
    const heavy = golem(false);
    expect(heavy.automaticBonuses.map((bonus) => bonus.source)).toEqual([
      'Golem: Chassi',
      'Escamas Dracônicas',
    ]);
    // 10 + Brunea 5 + escudo 1 + Chassi 2 + Escamas 2 (sem a Destreza: Brunea é pesada).
    expect(heavy.defense).toBe(20);
    expect(golem(true).defense).toBe(22);
  });

  it('PV máximos acompanham a Constituição editada (auditoria 2026-12-08)', () => {
    const golem = [{ pvInitial: 20, pvPerLevel: 5, level: 3 }];
    const before = t20HitPointsFor(golem, 4);
    expect(t20HitPointsAfterConstitution(before, 4, 5, 3)).toBe(t20HitPointsFor(golem, 5));
    expect(t20HitPointsAfterConstitution(24, 4, 5, 1)).toBe(25);
  });

  it('Chassi do Golem: penalidade de armadura –2 nas perícias que a sofrem (livro básico)', () => {
    const base = {
      identity: { classes: [{ key: 'guerreiro', name: 'Guerreiro', level: 1 }], speed: 6 },
    };
    const human = computeT20Derived(
      parseT20Sheet({ ...base, identity: { ...base.identity, race: 'Humano' } }),
    );
    const golem = computeT20Derived(
      parseT20Sheet({ ...base, identity: { ...base.identity, race: 'Golem' } }),
    );
    expect(golem.skills.acrobacia.total - human.skills.acrobacia.total).toBe(-2);
    expect(golem.skills.percepcao.total).toBe(human.skills.percepcao.total);
  });

  it('Golem desperto: só o chassi de Ferro dá +2 na Defesa e penalidade –2 (Ameaças de Arton)', () => {
    const desperto = (raceVariant: string) =>
      computeT20Derived(
        parseT20Sheet({
          identity: {
            race: 'Golem desperto',
            raceVariant,
            classes: [{ key: 'guerreiro', name: 'Guerreiro', level: 1 }],
            speed: 6,
          },
        }),
      );
    expect(desperto('Chassi: Ferro').defense - desperto('Chassi: Barro').defense).toBe(2);
    expect(
      desperto('Chassi: Ferro').skills.acrobacia.total -
        desperto('Chassi: Barro').skills.acrobacia.total,
    ).toBe(-2);
  });

  it('tamanho: Furtividade muda (Grande −2, Pequeno +2…), a Defesa não (só a Destreza do golem)', () => {
    const golem = (size: 'medio' | 'grande' | 'pequeno' | 'minusculo' | 'enorme', des: number) =>
      computeT20Derived(
        parseT20Sheet({
          attributes: { for: 1, des, con: 0, int: 0, sab: 0, car: -1 },
          identity: {
            race: 'Golem desperto',
            raceVariant: 'Chassi: Ferro',
            size,
            classes: [{ key: 'guerreiro', name: 'Guerreiro', level: 1 }],
            speed: 6,
          },
        }),
      );
    const medio = golem('medio', 0);
    const grande = golem('grande', -1);
    // A Defesa do Grande cai 1 só pela Destreza –1; o tamanho não tira mais nada.
    expect(medio.defense - grande.defense).toBe(1);
    expect(grande.defenseParts.join(' ')).not.toMatch(/Tamanho/);
    // Furtividade: –1 da Destreza e –2 do tamanho.
    expect(grande.skills.furtividade.total - medio.skills.furtividade.total).toBe(-3);
    expect(grande.automaticBonuses).toContainEqual({
      source: 'Tamanho Grande',
      effect: { skills: { furtividade: -2 } },
    });
    expect(golem('pequeno', 0).skills.furtividade.total - medio.skills.furtividade.total).toBe(2);
    expect(golem('minusculo', 0).skills.furtividade.total - medio.skills.furtividade.total).toBe(5);
    expect(golem('enorme', 0).skills.furtividade.total - medio.skills.furtividade.total).toBe(-5);
  });

  it('deslocamento pela metade conta depois do bônus dos poderes', () => {
    const sheet = parseT20Sheet({ identity: { speed: 9 }, powers: [power('Atlético')] });
    const full = computeT20Derived(sheet).speed;
    expect(full).toBe(12);
    expect(computeT20Derived(sheet, ['lento']).speed).toBe(6);
  });
});
