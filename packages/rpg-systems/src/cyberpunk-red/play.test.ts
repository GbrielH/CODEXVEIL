import { describe, expect, it } from 'vitest';
import {
  afterAttack,
  ammoFits,
  attackModes,
  attackOptions,
  buildCpBook,
  buyItem,
  cyberpunkSheetSchema,
  describeCheck,
  gmAdjustHumanity,
  skillRollParts,
  humanityBandsForGm,
  humanityGmLine,
  planAttack,
  reloadWeapon,
  rollAttackDamage,
  rollCheck,
  rollInjury,
  rollTherapy,
  therapyBlock,
  type CpRoller,
} from './index';

/** Dados combinados, na ordem em que serão rolados. */
const roller = (...rolls: number[][]) => {
  const asked: string[] = [];
  const roll: CpRoller = (expression) => {
    asked.push(expression);
    return Promise.resolve(rolls.shift() ?? null);
  };
  return { roll, asked };
};
const weapon = {
  mode: 'ranged',
  skill: 'handgun',
  damage: '2d6',
  magazine: 12,
  ammo: 'Pistola Pesada',
  rof: 2,
  autofire: 3,
  suppressive: true,
  range: 'pistol',
  name: 'Arma de teste',
  loaded: 12,
};
const sheet = cyberpunkSheetSchema.parse({
  stats: { ref: 6, dex: 6, body: 5 },
  skills: [
    { skill: 'handgun', level: 4 },
    { skill: 'autofire', level: 2 },
  ],
  weapons: [weapon],
  cyberware: [
    {
      id: 'c1',
      key: 'garra',
      name: 'Garra',
      weapon: { mode: 'melee', skill: 'melee-weapon', damage: '2d6' },
    },
  ],
  inventory: [{ name: 'Munição (Pistola Pesada)', type: 'ammo', quantity: 5 }],
  money: 600,
});
const book = buildCpBook([
  {
    kind: 'cp_table',
    key: 'range-dv',
    name: 'Alcance',
    data: { columns: [6, 12], rows: [{ key: 'pistol', label: 'P', values: [13, null] }] },
  },
  {
    kind: 'cp_injury',
    key: 'body-7',
    name: 'Lesão de teste',
    data: { location: 'body', roll: 7 },
  },
  {
    kind: 'cp_cyberware',
    key: 'peca',
    name: 'Peça',
    data: { group: 'internal', cost: 500, dice: '1d6/2', humanity: 2 },
  },
  { kind: 'cp_gear', key: 'w', name: 'Nova', data: { type: 'weapon', cost: 100, weapon } },
]);

describe('testes com os dados da mesa', () => {
  it('rola o segundo d10 só nos naturais 10 e 1', async () => {
    const normal = roller([6]);
    expect(await rollCheck(normal.roll, { label: 'T', bonus: 8, target: 13 })).toMatchObject({
      total: 14,
      success: true,
      critical: null,
    });
    expect(normal.asked).toEqual(['1d10+8']);
    const high = roller([10], [4]);
    expect(await rollCheck(high.roll, { label: 'T', bonus: 0 })).toMatchObject({
      total: 14,
      success: null,
      critical: 'sucesso',
      dice: [10, 4],
    });
    const low = roller([1], [4]);
    expect(await rollCheck(low.roll, { label: 'T', bonus: -2, target: 9 })).toMatchObject({
      total: -5,
      success: false,
      critical: 'falha',
    });
    expect(low.asked).toEqual(['1d10-2', '1d10']);
    const ignored = roller([1]);
    const recovered = await rollCheck(ignored.roll, { label: 'T', bonus: 5, ignoreFumble: true });
    expect(recovered).toMatchObject({ total: 6, critical: null });
    expect(await rollCheck(roller().roll, { label: 'T', bonus: 0 })).toBeNull();
  });
});

describe('ataques', () => {
  const [gun, claw] = attackOptions(sheet);
  it('lista armas, implantes e o ataque desarmado', () => {
    expect(attackOptions(sheet).map((item) => item.id)).toEqual(['w0', 'c1', 'briga']);
    expect([gun!.halfArmor, claw!.halfArmor]).toEqual([false, true]);
    expect(attackModes(gun!.weapon)).toEqual(['normal', 'mirado', 'automatico', 'supressivo']);
    expect(attackModes(claw!.weapon)).toEqual(['normal', 'mirado']);
  });

  it('usa a DV do alcance, a penalidade e a munição', () => {
    const plan = planAttack(sheet, book, gun!, {
      mode: 'normal',
      meters: 5,
      penalties: [{ label: 'Gravemente ferido', value: -2 }],
    });
    expect(plan).toMatchObject({ bonus: 8, target: 13, shots: 1, blocked: null });
    expect(planAttack(sheet, book, gun!, { mode: 'normal', meters: 10 }).blocked).toMatch(
      'alcance',
    );
    expect(planAttack(sheet, book, gun!, { mode: 'mirado', meters: 5 }).bonus).toBe(2);
    expect(planAttack(sheet, book, claw!, { mode: 'normal', defense: 12 })).toMatchObject({
      target: 12,
      shots: 0,
    });
    const spent = afterAttack(sheet, gun!, 10);
    expect(spent.weapons[0]!.loaded).toBe(2);
    const next = attackOptions(spent)[0]!;
    expect(planAttack(spent, book, next, { mode: 'supressivo' }).blocked).toMatch('Faltam');
  });

  it('o dano automático multiplica pela margem e dois 6 marcam a lesão', async () => {
    const auto = roller([3, 4]);
    const attack = { mode: 'automatico' as const, total: 18, target: 13 };
    expect(await rollAttackDamage(auto.roll, gun!, attack)).toMatchObject({
      total: 21,
      critical: false,
    });
    const crit = await rollAttackDamage(roller([6, 6]).roll, claw!, { ...attack, mode: 'normal' });
    expect(crit).toMatchObject({ total: 12, critical: true, halfArmor: true });
    expect((await rollInjury(roller([3, 4]).roll, book, 'body'))?.name).toBe('Lesão de teste');
    expect(await rollInjury(roller([1, 1]).roll, book, 'body')).toBeUndefined();
  });
});

describe('munição e compras', () => {
  it('recarrega com o que há no inventário', () => {
    const empty = afterAttack(sheet, attackOptions(sheet)[0]!, 10);
    const first = reloadWeapon(empty, 0);
    expect(first.message).toBeNull();
    expect(first.sheet.weapons[0]!.loaded).toBe(7);
    expect(first.sheet.inventory[0]!.quantity).toBe(0);
    expect(reloadWeapon(first.sheet, 0).message).toMatch('Sem munição');
    expect(ammoFits('Balotes', 'Munição básica (espingarda)')).toBe(true);
    expect(ammoFits('Pistola Pesada', 'Munição básica (Pistola Muito Pesada)')).toBe(false);
  });

  it('a terapia devolve Humanidade até o máximo', async () => {
    const hurt = { ...sheet, money: 600, humanity: { current: 20, permanentLoss: 0, log: [] } };
    const healed = await rollTherapy(roller([3, 4]).roll, hurt, 'padrao');
    expect(healed!.humanity.current).toBe(27);
    expect(healed!.money).toBe(100);
    const near = { ...sheet, money: 600, humanity: { current: 48, permanentLoss: 0, log: [] } };
    expect((await rollTherapy(roller([6, 6]).roll, near, 'padrao'))!.humanity.current).toBe(50);
  });

  it('o mestre ajusta a Humanidade atual e a máxima, com registro', () => {
    const base = cyberpunkSheetSchema.parse({ stats: { emp: 6 }, humanity: { current: 50 } });
    expect(humanityGmLine(base)).toContain('Humanidade 50 de 60');
    const lower = gmAdjustHumanity(base, { max: 55, reason: 'trauma' }, '2026-12-20T10:00:00Z');
    expect(lower.humanity.permanentLoss).toBe(5);
    expect(lower.humanity.current).toBe(50);
    expect(lower.humanity.log[0]).toEqual({
      at: '2026-12-20T10:00:00Z',
      text: 'máxima 60 → 55 · trauma',
    });
    // Não passa do teto (EMP × 10 menos o cromo) e a atual acompanha o máximo.
    // Sem motivo, nada muda.
    expect(gmAdjustHumanity(lower, { current: 10 })).toBe(lower);
    expect(gmAdjustHumanity(lower, { current: 10, reason: '   ' })).toBe(lower);
    const capped = gmAdjustHumanity(lower, { current: 99, max: 80, reason: 'terapia' }, 'x');
    expect(capped.humanity.permanentLoss).toBe(0);
    expect(capped.humanity.current).toBe(60);
    expect(capped.humanity.log).toHaveLength(2);
    // Sem mudança real, nada é registrado.
    expect(gmAdjustHumanity(capped, { current: 60, reason: 'nada' })).toBe(capped);
    expect(humanityBandsForGm(3).map((band) => band.from)).toEqual([30, 14, 7, 4, 2, 0]);
  });

  it('a linha do mestre conta −4 por borgware', () => {
    const borg = cyberpunkSheetSchema.parse({
      stats: { emp: 6 },
      humanity: { current: 40 },
      cyberware: [
        { id: 'a', key: 'braco', name: 'Braço', group: 'borgware', humanityLost: 9 },
        { id: 'b', key: 'olho', name: 'Olho', group: 'cyberoptics', humanityLost: 4 },
      ],
    });
    expect(humanityGmLine(borg)).toBe(
      'Humanidade 40 de 54 (EMP 6 × 10 = 60, −2 por implante com perda: 1 (−2), −4 por borgware: 1 (−4)).',
    );
  });

  it('a terapia sem dinheiro é recusada antes de rolar', async () => {
    const broke = { ...sheet, money: 999, humanity: { current: 20, permanentLoss: 0, log: [] } };
    expect(therapyBlock(broke, 'padrao')).toBeNull();
    expect(therapyBlock(broke, 'extrema')).toMatch('Dinheiro insuficiente');
    const dice = roller([6, 6, 6, 6]);
    expect(await rollTherapy(dice.roll, broke, 'extrema')).toBeNull();
  });

  it('cyberware comprado em jogo rola a Humanidade e arma de qualidade muda de preço', async () => {
    const chrome = { kind: 'cp_cyberware' as const, key: 'peca', quantity: 1 };
    const bought = await buyItem(roller([5]).roll, sheet, book, chrome);
    expect(bought).toMatchObject({ cost: 500, humanity: 3 });
    expect(bought!.sheet.money).toBe(100);
    expect(await buyItem(roller([5]).roll, bought!.sheet, book, chrome)).toBeNull();
    const line = { kind: 'cp_gear' as const, key: 'w', quantity: 1 };
    const gun = await buyItem(roller().roll, sheet, book, line, 'excelente');
    expect(gun).toMatchObject({ cost: 500 });
    expect(gun!.sheet.weapons.at(-1)!.quality).toBe('excelente');
  });
});

describe('conta aberta do teste', () => {
  it('mostra STAT em português, perícia, Sorte e o d10', () => {
    const parts = [
      ...skillRollParts({
        stat: 'ref',
        label: 'Armas Longas',
        level: 6,
        total: 14,
        bonuses: [{ source: 'Mira inteligente', value: 1 }],
      }),
      { label: 'Sorte', value: 2 },
      { label: 'Ferimentos', value: -2 },
    ];
    expect(parts[0]).toEqual({ label: 'Reflexos', value: 7 });
    expect(describeCheck({ dice: [8], critical: null, total: 22 }, parts)).toBe(
      'Reflexos 7 + Armas Longas 6 + Mira inteligente 1 + Sorte 2 − Ferimentos 2 + 1d10 (8) = 22',
    );
    expect(describeCheck({ dice: [1, 3], critical: 'falha', total: 12 }, parts.slice(0, 2))).toBe(
      'Reflexos 7 + Armas Longas 6 + 1d10 (1 − 3) = 12',
    );
  });
});
