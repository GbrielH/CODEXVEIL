import { describe, expect, it } from 'vitest';
import {
  acquireItem,
  activeSituations,
  afterAttack,
  applyDamage,
  quickHpChange,
  attackOptions,
  attackParts,
  buildCpBook,
  buyItem,
  chromePassives,
  chromePurchaseCheck,
  chromeRegionCounts,
  chromeRoots,
  chromeSides,
  chromeSeal,
  CP_CHROME_EFFECTS,
  CP_CHROME_IMAGE_KEYS,
  cyberpunkSheetSchema,
  cyberwareIssues,
  detailForHost,
  humanityBand,
  humanitySign,
  installCyberware,
  injuryAttackPenalty,
  maskHumanity,
  moveNow,
  optionsForHost,
  penaltyParts,
  planAttack,
  rollTherapy,
  setBayWeapon,
  setEmbeddedLoaded,
  situationalModifiers,
  skillValue,
  slotsOf,
  chromeState,
  slotsUsed,
  weaponsForBay,
  type CyberpunkSheet,
} from './index';

// Itens de teste com números próprios: os do livro só existem no pacote importado.
const chrome = (key: string, name: string, data: Record<string, unknown> = {}) => ({
  kind: 'cp_cyberware' as const,
  key,
  name,
  data: { group: 'neuralware', cost: 100, dice: '1d6', humanity: 3, uses: 1, text: '', ...data },
});
const gear = (key: string, name: string, data: Record<string, unknown>) => ({
  kind: 'cp_gear' as const,
  key,
  name,
  data: { cost: 100, text: '', ...data },
});
const gun = { mode: 'ranged', skill: 'handgun', damage: '2d6', magazine: 8, ammo: 'x', rof: 2 };
const limb = { group: 'cyberlimbs', uses: 0, dice: '2d6', humanity: 7 };
const book = buildCpBook([
  chrome('link-neural', 'Link Neural', { gives: 5, uses: 0 }),
  chrome('sandevistan', 'Sandevistan', { base: 'link-neural' }),
  chrome('cyberbraco', 'Cyberbraço', { ...limb, gives: 4 }),
  chrome('cyberperna', 'Cyberperna', { ...limb, gives: 3 }),
  chrome('conjunto-de-cyberaudio', 'Conjunto de Cyberáudio', {
    group: 'cyberaudio',
    gives: 3,
    uses: 0,
  }),
  chrome('matriz-de-sensores', 'Matriz de Sensores', { group: 'borgware', uses: 0 }),
  chrome('medscanner', 'Medscanner', { ...limb, base: 'cyberbraco', uses: 2 }),
  chrome('escudo-embutido', 'Escudo Embutido', { ...limb, base: 'cyberbraco', uses: 3 }),
  chrome('arma-a-distancia-embutida', 'Arma Embutida', { ...limb, base: 'cyberbraco', uses: 2 }),
  chrome('cobertura-realskinntm', 'Cobertura Realskinn', { ...limb, base: 'limb' }),
  chrome('dartgun', 'Dartgun', { group: 'cyberoptics', base: '', uses: 0 }),
  gear('weapon-pistola-de-dardos', 'Pistola', { type: 'weapon', weapon: gun }),
  gear('armor-escudo-balistico', 'Escudo', { type: 'armor', armor: { sp: 0, penalty: 0, hp: 9 } }),
]);
const make = (data: Record<string, unknown> = {}): CyberpunkSheet =>
  cyberpunkSheetSchema.parse(data);
const buy = (sheet: CyberpunkSheet, key: string, extra = {}) =>
  acquireItem(sheet, book, { kind: 'cp_cyberware', key, quantity: 1, ...extra });
const piece = (key: string, extra = {}) => ({ id: key, key, name: key, ...extra });

describe('auditoria dos 96 implantes', () => {
  it('todo implante do livro tem o efeito escrito', () => {
    expect(CP_CHROME_IMAGE_KEYS.filter((key) => !CP_CHROME_EFFECTS[key])).toEqual([]);
    expect(Object.keys(CP_CHROME_EFFECTS)).toHaveLength(CP_CHROME_IMAGE_KEYS.length);
  });
  it('perícias: Techscanner, três tatuagens e aparelho de mão que não soma com o implante', () => {
    const base = make();
    const plus = (sheet: CyberpunkSheet, skill: string) =>
      skillValue(sheet, skill).total - skillValue(base, skill).total;
    for (const skill of ['basic-tech', 'cybertech', 'electronics-security', 'weaponstech'])
      expect(plus(make({ cyberware: [piece('techscanner')] }), skill)).toBe(2);
    const tattoos = (n: number) =>
      make({
        cyberware: Array.from({ length: n }, (_, i) => piece('tatuagem-luminosa', { id: `t${i}` })),
      });
    expect(plus(tattoos(2), 'wardrobe')).toBe(0);
    expect(plus(tattoos(3), 'wardrobe')).toBe(2);
    const inventory = [
      { name: 'Escâner Médico', key: 'gear-escaner-medico', type: 'gear', quantity: 1 },
    ];
    expect(plus(make({ inventory }), 'first-aid')).toBe(2);
    expect(plus(make({ inventory, cyberware: [piece('medscanner')] }), 'first-aid')).toBe(2);
  });
  it('situações viram botão e só valem na perícia certa', () => {
    const sheet = make({
      cyberware: [piece('audicao-amplificada'), piece('audiovox')],
      injuries: [
        {
          name: 'Perda da língua',
          location: 'head',
          text: '-4 para todas as Ações envolvendo a Fala.',
        },
      ],
    });
    const ids = situationalModifiers(sheet).map((item) => item.id);
    expect(ids).toHaveLength(3);
    const total = (skill: string) =>
      activeSituations(sheet, ids, skill).reduce((sum, item) => sum + item.value, 0);
    expect(total('perception')).toBe(2 - 4);
    expect(total('acting')).toBe(2 - 4);
    expect(total('stealth')).toBe(-4);
    expect(chromePassives(make({ cyberware: [piece('guelras')] }))).toHaveLength(1);
  });
  it('Lente de Aumento soma no tiro mirado a partir de 51 m', () => {
    const sheet = make({ cyberware: [piece('lente-de-aumento'), piece('sensor-de-mira')] });
    const total = (meters: number, aimed = true) =>
      attackParts(sheet, { skill: 'handgun', quality: 'padrao' }, { aimed, meters }).reduce(
        (sum, part) => sum + part.value,
        0,
      );
    expect(total(51) - total(50)).toBe(1);
    expect(total(80, false) - total(10, false)).toBe(0);
  });
  it('Dartgun atira uma vez e recarrega; o escudo do braço entra e sai com a peça', () => {
    const armed = buy(make(), 'dartgun');
    const option = attackOptions(armed).find((item) => item.source === 'cyberware')!;
    expect(option.weapon).toMatchObject({ magazine: 1, loaded: 1, damage: '2d6' });
    const spent = afterAttack(armed, option, 1);
    const empty = attackOptions(spent).find((item) => item.source === 'cyberware')!;
    expect(planAttack(spent, book, empty, { mode: 'normal', defense: 5 }).blocked).toMatch(
      'recarregue',
    );
    const again = setEmbeddedLoaded(spent, option.id, true);
    expect(attackOptions(again)[0]!.weapon.loaded).toBe(1);
    const shield = buy(buy(make(), 'cyberbraco'), 'escudo-embutido');
    expect(shield.armor.shield).toMatchObject({ hp: 9, maxHp: 9 });
  });
  it('arma da ficha guardada dentro do braço volta para a mão se a peça sair', () => {
    const start = buy(
      buy(make({ weapons: [{ ...gun, name: 'P', hands: 1 }] }), 'cyberbraco'),
      'arma-a-distancia-embutida',
    );
    const bay = start.cyberware[1]!;
    expect(weaponsForBay(start, bay)).toHaveLength(1);
    const stored = setBayWeapon(start, bay.id, 0);
    expect(stored.weapons[0]!.host).toBe(bay.id);
    expect(setBayWeapon(stored, bay.id, null).weapons[0]!.host).toBe('');
  });
});

describe('classe médica e espaços', () => {
  it('prótese médica não custa, não abre espaços e não aceita opção', () => {
    const medical = buy(make(), 'cyberbraco', { grade: 'medica', detail: 'direito' });
    const arm = medical.cyberware[0]!;
    expect(arm).toMatchObject({ grade: 'medica', humanityLost: 0, gives: 0 });
    expect(medical.humanity.current).toBe(make().humanity.current);
    expect(chromeSeal(arm, true).text).toMatch('sem custo de Humanidade');
    expect(optionsForHost(book, medical, arm.id)).toEqual([]);
    const check = chromePurchaseCheck(medical, book, { key: 'medscanner', detail: 'direito' });
    expect(check?.blocked).toMatch('classe médica');
    expect(check?.needs?.key).toBe('cyberbraco');
    const sneaky = {
      ...medical,
      cyberware: [arm, { ...arm, id: 'x', grade: 'comum' as const, host: arm.id }],
    };
    expect(cyberwareIssues(sneaky).join(' ')).toMatch('classe médica');
  });
  it('a peça comum entra no lugar da médica do mesmo lado e cobra a Humanidade', () => {
    const medical = buy(make(), 'cyberbraco', { grade: 'medica', detail: 'direito' });
    const check = chromePurchaseCheck(medical, book, { key: 'cyberbraco', detail: 'direito' });
    expect(check?.blocked).toBeNull();
    expect(check?.lines.join(' ')).toMatch('no lugar da prótese');
    const next = buy(medical, 'cyberbraco', { detail: 'direito' });
    expect(next.cyberware).toHaveLength(1);
    expect(next.cyberware[0]).toMatchObject({ grade: 'comum', gives: 4, side: 'direito' });
    expect(next.humanity.current).toBe(medical.humanity.current - 7);
  });
  it('compra pelo espaço: só o que cabe, na peça escolhida, contando os espaços', () => {
    let sheet = buy(make(), 'cyberbraco', { detail: 'direito' });
    sheet = buy(sheet, 'cyberbraco', { detail: 'esquerdo' });
    const left = sheet.cyberware[1]!;
    const fits = optionsForHost(book, sheet, left.id).map((item) => item.key);
    expect(fits).toContain('medscanner');
    expect(fits).not.toContain('sandevistan');
    expect(detailForHost(sheet, book, left.id, 'medscanner')).toBe('esquerdo');
    const next = buy(sheet, 'medscanner', { host: left.id, detail: 'esquerdo' });
    expect(next.cyberware[2]!.host).toBe(left.id);
    expect([slotsUsed(next, left.id), slotsOf(next, left)]).toEqual([2, 4]);
    expect(
      chromePurchaseCheck(next, book, { key: 'escudo-embutido', detail: 'esquerdo', host: left.id })
        ?.blocked,
    ).toMatch('Sem espaço');
    // A opção não se repete na lista da região: só a peça do corpo aparece.
    expect(chromeRoots(next)).toHaveLength(2);
    // O mapa do corpo conta braços, não o que está dentro deles.
    expect(chromeSides(next).arms).toBe('1 dir. · 1 esq.');
    expect(chromeRegionCounts(next).arms).toEqual({ pieces: 2, options: 1 });
  });
  it('cobertura não gasta espaço, e a ficha e a loja dizem isso', () => {
    let sheet = buy(make(), 'cyberbraco', { detail: 'direito' });
    const arm = sheet.cyberware[0]!;
    sheet = buy(sheet, 'medscanner', { host: arm.id, detail: 'direito' });
    const check = chromePurchaseCheck(sheet, book, {
      key: 'cobertura-realskinntm',
      detail: 'direito',
      host: arm.id,
    });
    expect(check?.lines.join(' ')).toMatch('não ocupa espaço; ficam 2 de 4 ocupados');
    const next = buy(sheet, 'cobertura-realskinntm', { host: arm.id, detail: 'direito' });
    expect(slotsUsed(next, arm.id)).toBe(2);
    const states = next.cyberware.slice(1).map((piece) => chromeState(next, piece));
    expect(states[0]).toMatch('ocupa 2 espaços');
    expect(states[1]).toMatch('não ocupa espaço');
  });
  it('Matriz de Sensores abre cinco espaços a mais no cyberáudio', () => {
    const sheet = buy(buy(make(), 'conjunto-de-cyberaudio'), 'matriz-de-sensores');
    expect(slotsOf(sheet, sheet.cyberware[0]!)).toBe(8);
  });
});

describe('ferimento em todas as contas', () => {
  const sheet = make({ stats: { move: 8, body: 6, will: 6 } });
  it('parcelas com nome e MOVE reduzido até 1', () => {
    expect(penaltyParts(sheet, 40, 40)).toEqual([]);
    expect(penaltyParts(sheet, 19, 40)).toEqual([{ label: 'Gravemente ferido', value: -2 }]);
    expect(penaltyParts(sheet, 0, 40)[0]!.value).toBe(-4);
    expect(moveNow(sheet, 40, 40)).toMatchObject({ move: 8, meters: 16, reduced: false });
    expect(moveNow(sheet, 0, 40)).toMatchObject({ move: 2, meters: 4, reduced: true });
    const slow = {
      ...sheet,
      injuries: [
        {
          name: 'Perna quebrada',
          location: 'body' as const,
          text: '-4 no MOVE (mínimo de 1)',
          treatment: '',
          quickFixed: false,
        },
      ],
    };
    expect(moveNow(slow, 0, 40).move).toBe(1);
  });
  it('dano em quem já está mortal: lesão automática, +5 e Teste de Morte +1', () => {
    const hit = applyDamage(sheet, { hp: 0, damage: 4, location: 'body' });
    expect(hit).toMatchObject({ autoInjury: true, taken: 9, hp: -9 });
    expect(hit.sheet.deathPenalty).toBe(1);
    expect(applyDamage(sheet, { hp: 20, damage: 4, location: 'body' }).autoInjury).toBe(false);
    // O atalho de PV do mestre: mesma penalidade, com a Lesão Crítica avisada.
    const quick = quickHpChange(sheet, 0, 'damage', 4);
    expect(quick?.injuryDue).toBe(true);
    expect(quick?.sheet.deathPenalty).toBe(sheet.deathPenalty + 1);
    expect(quickHpChange(sheet, 20, 'damage', 30)).toBeNull();
    expect(quickHpChange(quick!.sheet, 0, 'heal', 1)?.sheet.deathPenalty).toBe(0);
  });
  it('lesão que pesa só no ataque daquele tipo', () => {
    const hurt = make({
      injuries: [{ name: 'Braço', location: 'body', text: '-2 para Ataques a Distância' }],
    });
    expect(injuryAttackPenalty(hurt, 'ranged')).toHaveLength(1);
    expect(injuryAttackPenalty(hurt, 'melee')).toHaveLength(0);
  });
});

describe('Humanidade sem número para o jogador', () => {
  const real = make({
    stats: { emp: 6 },
    humanity: { current: 23, permanentLoss: 4, log: [{ at: '2026-12-21T00:00:00Z', text: 'x' }] },
    cyberware: [piece('kerenzikov', { humanityLost: 13 })],
  });
  it('guarda só a dezena, a faixa e o sinal de custo; a frase não muda', () => {
    const shown = maskHumanity(real);
    expect(shown.humanity).toEqual({
      current: 20,
      permanentLoss: 0,
      log: [],
      band: humanityBand(real),
      healable: true,
      masked: true,
    });
    expect(shown.cyberware[0]!.humanityLost).toBe(1);
    expect(humanitySign(shown)).toEqual(humanitySign(real));
    expect(maskHumanity(make({ humanity: { current: -7 } })).humanity.current).toBe(-1);
  });
  it('comprar e fazer terapia não rolam no aparelho do jogador: o banco rola em segredo', async () => {
    const asked: string[] = [];
    const roll = (expression: string) => {
      asked.push(expression);
      return Promise.resolve([3, 4]);
    };
    const shown = maskHumanity(make({ money: 5000, humanity: { current: 30 } }));
    const bought = await buyItem(roll, shown, book, {
      kind: 'cp_cyberware',
      key: 'cyberbraco',
      quantity: 1,
    });
    expect(bought?.sheet.cyberware[0]!.humanityDice).toBe('2d6');
    expect(bought?.sheet.humanity.current).toBe(shown.humanity.current);
    const healed = await rollTherapy(roll, shown, 'padrao');
    expect(healed?.humanity.therapy).toBe('padrao');
    expect(await rollTherapy(roll, maskHumanity(make({ money: 5000 })), 'padrao')).toBeNull();
    expect(asked).toEqual([]);
  });
  it('instalar com o número (mestre) segue como antes', () => {
    const item = book.cyberware.find((entry) => entry.key === 'cyberbraco')!;
    expect(installCyberware(real, item, 5).humanity.current).toBe(18);
  });
});
