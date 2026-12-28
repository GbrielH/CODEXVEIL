import { describe, expect, it } from 'vitest';
import { SDS_LOYALTY, SDS_MANEUVERS, SDS_TORMENTS, SDS_WEAPONS, sdsWeaponByKey } from './data';
import {
  addAbility,
  sdsAvailableAbilities,
  sdsAvailableManeuvers,
  sdsLevelRequirement,
  fateReduceDamage,
  formatBreakdown,
  sdsApplyCart,
  sdsCanAfford,
  sdsCartChangeAllowed,
  sdsCartCents,
  sdsDerivedBreakdown,
  sdsPossessions,
  addEquipment,
  advanceDuel,
  buyShopItem,
  rollMountLife,
  sdsShopItems,
  setMountPoints,
  startDuel,
  swapDuelCard,
  applyDamage,
  attackBonus,
  bestHand,
  bountyFor,
  canDrawFate,
  canLevelUp,
  confirmCritical,
  createDeck,
  creationIssues,
  d3FromD6,
  d66,
  damageTotal,
  deathRoll,
  drawFate,
  duelWinner,
  endCombat,
  endSession,
  fire,
  fleeDuel,
  fortunateSon,
  gimmeShelterDice,
  levelUp,
  luckTest,
  mountDerived,
  mountSpeedBonus,
  npcStats,
  parseDamage,
  reload,
  reloadCost,
  resolveAttack,
  resolveAttributeTest,
  resolveContest,
  resolveTest,
  restHealing,
  sdsDerived,
  shuffle,
  spendAttributePoint,
  spendFate,
  tormentText,
  wantedBounty,
  weaponBreaks,
  weaponDamage,
  xpFromAnswers,
} from './rules';
import {
  createDefaultSdsSheet,
  parseSdsSheet,
  type SdsCard,
  type SdsSheet,
  type SdsWeaponEntry,
} from './sheet';
import { somDasSeisSystem } from './index';

const c = (rank: number, suit: SdsCard['suit']): SdsCard => ({ rank, suit });

function readySheet(): SdsSheet {
  const sheet = createDefaultSdsSheet();
  return {
    ...sheet,
    attributes: { fisico: 1, agilidade: 2, intelecto: 1, coragem: 0 },
    hpRolls: [6],
    hp: 12,
    backgrounds: { ...sheet.backgrounds, combate: 2, montaria: 1, medicina: 1, labuta: 1 },
    abilities: [
      { key: 'lets-dance', maneuver: '', notes: '' },
      { key: 'fortunate-son', maneuver: '', notes: '' },
    ],
    torment: { column: 1, row: 1, text: tormentText(1, 1), redeemed: false },
  };
}

const revolver = (): SdsWeaponEntry => ({
  id: 'r1',
  key: 'revolver',
  name: 'Revólver',
  damage: '1d6',
  ammo: 6,
  loaded: 6,
  mods: [],
  broken: false,
  notes: '',
});

describe('criação', () => {
  it('PV = 6 + (1d6+2) por Físico; Ações = 1 + Agilidade; Iniciativa = 1 + Coragem; Defesa 5', () => {
    const derived = sdsDerived(readySheet());
    expect(derived.hpMax).toBe(12);
    expect(derived.actions).toBe(3);
    expect(derived.initiative).toBe(1);
    expect(derived.defense).toBe(5);
    expect(createDefaultSdsSheet().moneyCents).toBe(15000);
  });

  it('aceita uma ficha completa e aponta pendências', () => {
    expect(creationIssues(readySheet())).toEqual([]);
    const sheet = readySheet();
    sheet.attributes.coragem = 1;
    expect(creationIssues(sheet).join(' ')).toMatch(/exatamente 4 pontos/);
  });

  it('Antecedentes: 4 + Intelecto (ou 5 pela campanha) e no máximo 2 no 1º nível', () => {
    const sheet = readySheet();
    sheet.backgrounds.combate = 3;
    sheet.backgrounds.labuta = 0;
    expect(creationIssues(sheet).join(' ')).toMatch(/no máximo 2/);
    expect(creationIssues(readySheet(), { backgroundPoints: 5 }).join(' ')).toMatch(
      /Distribua 6 pontos de Antecedentes/,
    );
  });

  it('exige a rolagem de PV de cada ponto de Físico', () => {
    const sheet = { ...readySheet(), hpRolls: [] };
    expect(creationIssues(sheet).join(' ')).toMatch(/faltam 1/);
  });

  it('2 habilidades, sem repetir; Another One pode repetir com outra manobra', () => {
    const sheet = readySheet();
    sheet.abilities = [
      { key: 'another-one-bites-the-dust', maneuver: 'suplex', notes: '' },
      { key: 'another-one-bites-the-dust', maneuver: 'suplex', notes: '' },
    ];
    expect(creationIssues(sheet).join(' ')).toMatch(/duas vezes/);
    sheet.abilities[1] = { key: 'another-one-bites-the-dust', maneuver: 'kung-fu', notes: '' };
    expect(creationIssues(sheet)).toEqual([]);
  });

  it('Tormento: tabela 6×6 (coluna e linha por 1d6)', () => {
    expect(SDS_TORMENTS).toHaveLength(6);
    expect(SDS_TORMENTS.every((column) => column.rows.length === 6)).toBe(true);
    expect(tormentText(1, 1)).toBe('Vingança pelo amor da minha vida');
    expect(tormentText(6, 5)).toBe('Dever com meu cavalo');
    expect(tormentText(3, 4)).toBe('Vício em apostas');
  });

  it('compras não passam de $150', () => {
    expect(creationIssues({ ...readySheet(), moneyCents: -1 }).join(' ')).toMatch(/\$150/);
  });
});

describe('testes', () => {
  it('Antecedente: 1d6 + pontos, alvo 7', () => {
    expect(resolveTest({ roll: 5, bonus: 2 }).success).toBe(true);
    expect(resolveTest({ roll: 4, bonus: 2 }).success).toBe(false);
    expect(resolveTest({ roll: 4, bonus: 2, target: 6 }).success).toBe(true);
  });

  it('Forçar a Rolagem baixa o alvo em 1', () => {
    const forced = resolveTest({ roll: 4, bonus: 2, forced: true });
    expect(forced.target).toBe(6);
    expect(forced.success).toBe(true);
  });

  it('Atributo, Contra e Sorte', () => {
    expect(resolveAttributeTest(5, 2).success).toBe(true);
    expect(resolveContest(7, 6)).toBe(1);
    expect(resolveContest(6, 6)).toBe(0);
    expect(luckTest(4)).toBe(true);
    expect(luckTest(3)).toBe(false);
  });

  it('1d3 e 1d66', () => {
    expect([1, 2, 3, 4, 5, 6].map(d3FromD6)).toEqual([1, 2, 3, 1, 2, 3]);
    expect(d66(3, 5)).toBe(35);
  });
});

describe('Cartas de Sina', () => {
  it('no máximo 2 por sessão; voltam ao baralho no fim', () => {
    let sheet = readySheet();
    sheet = drawFate(sheet, c(14, 'espadas'));
    sheet = drawFate(sheet, c(9, 'copas'));
    expect(canDrawFate(sheet)).toBe(false);
    expect(() => drawFate(sheet, c(2, 'paus'))).toThrow(/2 Cartas/);
    sheet = spendFate(sheet, 0);
    expect(sheet.fate.cards).toEqual([c(9, 'copas')]);
    expect(canDrawFate(sheet)).toBe(false);
    sheet = endSession(sheet);
    expect(sheet.fate).toEqual({ cards: [], drawnThisSession: 0 });
    expect(canDrawFate(sheet)).toBe(true);
  });
});

describe('combate', () => {
  it('acerta com resultado ≥ Defesa; 1 sempre falha; cobertura, surpresa e mira', () => {
    expect(resolveAttack({ roll: 3, attackBonus: 2, targetDefense: 5 }).hit).toBe(true);
    expect(resolveAttack({ roll: 2, attackBonus: 2, targetDefense: 5 }).hit).toBe(false);
    expect(resolveAttack({ roll: 1, attackBonus: 9, targetDefense: 5 }).hit).toBe(false);
    expect(resolveAttack({ roll: 3, attackBonus: 2, targetDefense: 5, cover: 2 }).hit).toBe(false);
    expect(
      resolveAttack({ roll: 1 + 2, attackBonus: 0, targetDefense: 5, surprised: true }).hit,
    ).toBe(true);
    expect(resolveAttack({ roll: 4, attackBonus: 0, targetDefense: 5, aimed: true }).hit).toBe(
      true,
    );
  });

  it('crítico com 6+6 e falha crítica com 1+1', () => {
    expect(resolveAttack({ roll: 6, attackBonus: 0, targetDefense: 5 }).criticalCandidate).toBe(
      true,
    );
    expect(confirmCritical(6, 6)).toBe('critical');
    expect(confirmCritical(1, 1)).toBe('fumble');
    expect(confirmCritical(6, 5)).toBeNull();
  });

  it('munição e recarga: revólver com 6 balas e 2 ações', () => {
    let weapon = revolver();
    weapon = fire(weapon, 2);
    expect(weapon.loaded).toBe(4);
    expect(reloadCost(weapon)).toBe(2);
    expect(reload(weapon).loaded).toBe(6);
    expect(() => fire({ ...weapon, loaded: 1 }, 2)).toThrow(/balas/);
    expect(reloadCost({ ...weapon, mods: ['recarga'] })).toBe(1);
    expect(reloadCost({ ...weapon, key: 'metralhadora', ammo: 1 })).toBe('turn');
  });

  it('tabela de 14 armas com os números do livro', () => {
    expect(SDS_WEAPONS).toHaveLength(14);
    expect(sdsWeaponByKey.get('escopeta')).toMatchObject({
      damage: '2d6',
      farDamage: '1d6',
      ammo: 2,
      reload: 3,
    });
    expect(sdsWeaponByKey.get('rifle-precisao')).toMatchObject({
      damage: '2d6+3',
      closeAttack: -2,
    });
    expect(sdsWeaponByKey.get('dinamite')).toMatchObject({ price: 3, damage: '4d6', area: true });
  });

  it('bônus de habilidades no ataque e no dano', () => {
    const sheet = readySheet();
    sheet.abilities = [{ key: 'light-my-fire', maneuver: '', notes: '' }];
    expect(attackBonus(sheet, revolver())).toBe(3);
    expect(weaponDamage(sheet, revolver())).toBe('1d6+2');
    expect(weaponDamage(sheet, { ...revolver(), mods: ['dano'] })).toBe('2d6+2');
    expect(weaponDamage(readySheet(), null)).toBe('1d3');
  });

  it('dano: 1d3 converte o d6', () => {
    const expression = parseDamage('1d3+1')!;
    expect(damageTotal(expression, [5])).toBe(3);
    expect(damageTotal(parseDamage('2d6+3')!, [4, 2])).toBe(9);
  });

  it('morte: 1 ou 6 volta com 1 PV; Fortunate Son uma vez por combate', () => {
    expect(deathRoll(1)).toEqual({ survives: true, hp: 1 });
    expect(deathRoll(6).survives).toBe(true);
    expect(deathRoll(3).survives).toBe(false);
    let sheet = applyDamage(readySheet(), 99);
    expect(sheet.dying).toBe(true);
    sheet = fortunateSon(sheet)!;
    expect(sheet.hp).toBe(3);
    expect(fortunateSon(applyDamage(sheet, 99))).toBeNull();
    expect(fortunateSon(endCombat(applyDamage(sheet, 99)))?.hp).toBe(3);
  });

  it('descanso: mato 1d3+1, cama 1d6+2', () => {
    expect(restHealing(readySheet(), 'mato', 5)).toBe(3);
    expect(restHealing(readySheet(), 'cama', 5)).toBe(7);
  });

  it('modificação quebra no 1d6 após o combate', () => {
    expect(weaponBreaks({ ...revolver(), mods: ['dano'] }, 2)).toBe(true);
    expect(weaponBreaks({ ...revolver(), mods: ['acerto'] }, 2)).toBe(false);
  });

  it('Gimme Shelter cresce a cada 2 níveis', () => {
    expect([1, 2, 3, 4, 6].map(gimmeShelterDice)).toEqual([1, 2, 2, 3, 4]);
  });
});

describe('duelo', () => {
  it('hierarquia das 10 mãos', () => {
    expect(
      bestHand([c(14, 'copas'), c(13, 'copas'), c(12, 'copas'), c(11, 'copas'), c(10, 'copas')])
        .name,
    ).toBe('Royal Flush');
    expect(
      bestHand([c(9, 'paus'), c(8, 'paus'), c(7, 'paus'), c(6, 'paus'), c(5, 'paus')]).name,
    ).toBe('Straight Flush');
    expect(
      bestHand([c(9, 'paus'), c(9, 'ouros'), c(9, 'copas'), c(9, 'espadas'), c(5, 'paus')]).name,
    ).toBe('Four of a Kind');
    expect(
      bestHand([c(9, 'paus'), c(9, 'ouros'), c(9, 'copas'), c(5, 'espadas'), c(5, 'paus')]).name,
    ).toBe('Full House');
    expect(
      bestHand([c(2, 'paus'), c(9, 'paus'), c(4, 'paus'), c(12, 'paus'), c(5, 'paus')]).name,
    ).toBe('Flush');
    expect(
      bestHand([c(14, 'paus'), c(2, 'ouros'), c(3, 'copas'), c(4, 'espadas'), c(5, 'paus')]).name,
    ).toBe('Straight');
    expect(
      bestHand([c(9, 'paus'), c(9, 'ouros'), c(9, 'copas'), c(4, 'espadas'), c(5, 'paus')]).name,
    ).toBe('Three of a Kind');
    expect(
      bestHand([c(9, 'paus'), c(9, 'ouros'), c(4, 'copas'), c(4, 'espadas'), c(5, 'paus')]).name,
    ).toBe('Two Pair');
    expect(
      bestHand([c(9, 'paus'), c(9, 'ouros'), c(2, 'copas'), c(4, 'espadas'), c(5, 'paus')]).name,
    ).toBe('One Pair');
    expect(
      bestHand([c(9, 'paus'), c(11, 'ouros'), c(2, 'copas'), c(4, 'espadas'), c(5, 'paus')]).name,
    ).toBe('High Card');
  });

  it('melhor mão com 2 cartas + 5 da mesa, desempate e fuga', () => {
    const board = [c(10, 'copas'), c(10, 'paus'), c(4, 'ouros'), c(7, 'espadas'), c(2, 'copas')];
    const duel = duelWinner([c(10, 'ouros'), c(3, 'paus')], [c(14, 'copas'), c(14, 'paus')], board);
    expect(duel.first.name).toBe('Three of a Kind');
    expect(duel.result).toBe(1);
    const kicker = duelWinner(
      [c(14, 'ouros'), c(3, 'paus')],
      [c(13, 'ouros'), c(3, 'espadas')],
      board,
    );
    expect(kicker.result).toBe(1);
    expect(fleeDuel(readySheet(), 'Don Mascareñas').dishonor).toEqual(['Don Mascareñas']);
  });

  it('baralho de 52 cartas embaralhado sem perder cartas', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(52);
    let seed = 7;
    const shuffled = shuffle(deck, (sides) => 1 + ((seed = (seed * 31 + 11) % 997) % sides));
    expect(new Set(shuffled.map((card) => `${card.rank}${card.suit}`)).size).toBe(52);
  });
});

describe('progressão', () => {
  it('mostra a diferença de XP e respeita o nível máximo da ficha', () => {
    const sheet = parseSdsSheet({ level: 3, xp: 27 });
    expect(sdsLevelRequirement(sheet, 10)).toBe('Faltam 3 XP');
    expect(canLevelUp({ ...sheet, xp: 30 }, 10)).toBe(true);
    const maximum = { ...sheet, level: 20, xp: 999 };
    expect(canLevelUp(maximum, 10)).toBe(false);
    expect(() => levelUp(maximum, 10)).toThrow('Nível máximo');
  });

  it('só oferece Another One com manobras diferentes', () => {
    const key = 'another-one-bites-the-dust';
    const sheet = parseSdsSheet({
      pendingAbilityPicks: 6,
      abilities: [{ key: 'paranoid' }, { key, maneuver: 'rasteira' }],
    });
    expect(sdsAvailableAbilities(sheet).some((item) => item.key === 'paranoid')).toBe(false);
    expect(sdsAvailableAbilities(sheet).some((item) => item.key === key)).toBe(true);
    expect(sdsAvailableManeuvers(sheet).some((item) => item.key === 'rasteira')).toBe(false);
    expect(() => addAbility(sheet, key, 'rasteira')).toThrow();
    expect(() => addAbility(sheet, key, 'inexistente')).toThrow();
    const complete = sdsAvailableManeuvers(sheet).reduce(
      (current, item) => addAbility(current, key, item.key),
      sheet,
    );
    expect(complete.abilities).toHaveLength(SDS_MANEUVERS.length + 1);
    expect(sdsAvailableAbilities(complete).some((item) => item.key === key)).toBe(false);
  });
  it('XP: 1 por SIM às perguntas', () => {
    expect(xpFromAnswers([true, false, true, true, false])).toBe(3);
    expect(xpFromAnswers([true, true, true, true, true, true])).toBe(6);
  });

  it('regra da casa: subir de nível dá +1 habilidade e +1 atributo', () => {
    let sheet = { ...readySheet(), xp: 10 };
    expect(canLevelUp(sheet, 10)).toBe(true);
    sheet = levelUp(sheet, 10);
    expect(sheet).toMatchObject({ level: 2, pendingAttributePoints: 1, pendingAbilityPicks: 1 });
    expect(() => levelUp(sheet, 10)).toThrow();
    sheet = spendAttributePoint(sheet, 'fisico', 7);
    expect(sdsDerived(sheet).hpMax).toBe(19);
    expect(sheet.hp).toBe(19);
    sheet = addAbility(sheet, 'paranoid');
    expect(sdsDerived(sheet).initiative).toBe(2);
  });
});

describe('montaria', () => {
  it('Fidelidade 1–4: +1 Potência no 2, +1 Vigor no 4', () => {
    expect(SDS_LOYALTY).toHaveLength(4);
    const mount = {
      ...createDefaultSdsSheet().mount,
      has: true,
      potencia: 2,
      vigor: 1,
      lifeRolls: [10],
    };
    expect(mountDerived(mount)).toMatchObject({
      potencia: 2,
      vigor: 1,
      lifeMax: 10,
      defense: 6,
      damage: 8,
    });
    expect(mountDerived({ ...mount, loyalty: 2 }).potencia).toBe(3);
    expect(mountDerived({ ...mount, loyalty: 4 })).toMatchObject({
      potencia: 3,
      vigor: 2,
      defense: 7,
    });
    const sheet = { ...readySheet(), mount };
    expect(mountSpeedBonus(sheet)).toBe(3);
  });
});

describe('reputação, recompensa e PDJs', () => {
  it('recompensa soma os crimes; reputação vai de −1 a +1', () => {
    expect(bountyFor([{ bounty: 400 }, { bounty: 50 }])).toBe(450);
    expect(() => parseSdsSheet({ reputation: { value: 2 } })).toThrow();
    expect(wantedBounty({ dice: '2d6', times: 100 }, [3, 4])).toBe(700);
    expect(wantedBounty({ fixed: 1500 }, [])).toBe(1500);
  });

  it('PDJ comum e importante', () => {
    expect(npcStats(2)).toEqual({ hpFormula: '2d6+6', defense: 5, attackBonus: 2, actions: 2 });
    expect(npcStats(3, true)).toMatchObject({ hpFormula: '3d6+15', actions: 4 });
  });

  it('sistema registrado com crédito CC BY-SA', () => {
    expect(somDasSeisSystem.license.licenseName).toBe('CC BY-SA 4.0');
    expect(somDasSeisSystem.license.attribution).toMatch(/Ramon Mineiro/);
    expect(somDasSeisSystem.initiativeBonus(readySheet())).toBe(1);
  });
});

describe('compras da criação', () => {
  const empty = { items: {}, weapons: {}, horse: 0 };

  it('soma itens, armas e montaria em centavos', () => {
    const revolver = SDS_WEAPONS.find((weapon) => weapon.key === 'revolver')!;
    expect(sdsCartCents({ ...empty, weapons: { revolver: 2 } })).toBe(revolver.price * 200);
    expect(sdsCartCents({ ...empty, horse: 40 })).toBe(4000);
  });

  it('não deixa o carrinho passar dos $150, mas deixa diminuir', () => {
    const expensive = [...SDS_WEAPONS].sort((a, b) => b.price - a.price)[0]!;
    expect(expensive.price).toBeGreaterThan(150);
    const over = { ...empty, weapons: { [expensive.key]: 1 } };
    expect(sdsCartChangeAllowed(empty, over)).toBe(false);
    expect(sdsCartChangeAllowed(empty, { ...empty, horse: 150 })).toBe(true);
    expect(sdsCartChangeAllowed(over, empty)).toBe(true);
  });

  it('a ficha final da criação junta as compras (mesma função no site e no app)', () => {
    const revolver = SDS_WEAPONS.find((weapon) => weapon.key === 'revolver')!;
    const base = parseSdsSheet({
      mount: { has: true, name: 'Poeira', vigor: 2, lifeRolls: [8, 9] },
    });
    const sheet = sdsApplyCart(
      base,
      { items: { Corda: 1 }, weapons: { revolver: 1 }, horse: 40 },
      4,
    );
    expect(sheet.weapons).toHaveLength(1);
    expect(sheet.weapons[0]).toMatchObject({ key: 'revolver', loaded: revolver.ammo ?? 0 });
    expect(sheet.mount).toMatchObject({ life: 17, loyalty: 1 });
    expect(sheet.moneyCents).toBe(
      15000 - sdsCartCents({ items: { Corda: 1 }, weapons: { revolver: 1 }, horse: 40 }),
    );
    const noHorse = sdsApplyCart({ ...base, mount: { ...base.mount, has: false } }, empty, 4);
    expect(noHorse.mount).toMatchObject({ vigor: 0, life: 0, lifeRolls: [] });
  });

  it('compra na ficha só com dinheiro suficiente', () => {
    const sheet = parseSdsSheet({ moneyCents: 1000 });
    expect(sdsCanAfford(sheet, 1000)).toBe(true);
    expect(sdsCanAfford(sheet, 1001)).toBe(false);
  });
});

describe('bolsa', () => {
  it('lista as armas da ficha (as mesmas do Combate) e os itens, sem duplicar', () => {
    const sheet = parseSdsSheet({
      weapons: [
        { id: 'revolver-1', key: 'revolver', name: 'Revólver', damage: '1d6', ammo: 6, loaded: 4 },
      ],
      equipment: [
        { name: 'Faca', quantity: 1 },
        { name: 'Corda', quantity: 2 },
      ],
    });
    const list = sdsPossessions(sheet);
    expect(list.map((entry) => `${entry.kind}:${entry.name}`)).toEqual([
      'arma:Revólver',
      'item:Faca',
      'item:Corda',
    ]);
    expect(list[0]!.detail).toContain('tambor 4/6');
  });
});

describe('Carta de Sina contra dano', () => {
  it('gasta a carta e devolve o PV sem passar do máximo', () => {
    const sheet = parseSdsSheet({
      hp: 3,
      fate: { cards: [{ rank: 5, suit: 'copas' }], drawnThisSession: 1 },
    });
    const result = fateReduceDamage(sheet, 0, 4, 6);
    expect(result.sheet.hp).toBe(6);
    expect(result.restored).toBe(3);
    expect(result.sheet.fate.cards).toHaveLength(0);
  });
});

describe('composição dos derivados', () => {
  it('explica a Iniciativa com Paranoid e soma igual ao derivado', () => {
    const sheet = parseSdsSheet({
      attributes: { fisico: 0, agilidade: 1, intelecto: 2, coragem: 1 },
      abilities: [{ key: 'paranoid' }],
    });
    const parts = sdsDerivedBreakdown(sheet).initiative;
    expect(formatBreakdown(parts)).toBe('1 base + Coragem 1 + Paranoid 1');
    expect(parts.reduce((sum, part) => sum + part.value, 0)).toBe(sdsDerived(sheet).initiative);
  });
});

describe('pendência da rolagem de PV', () => {
  it('aparece enquanto faltar rolar 1d6+2 por ponto de Físico', () => {
    const sheet = parseSdsSheet({
      attributes: { fisico: 2, agilidade: 1, intelecto: 1, coragem: 0 },
    });
    expect(creationIssues(sheet).some((issue) => issue.startsWith('Role 1d6+2 de PV'))).toBe(true);
    const rolled = { ...sheet, hpRolls: [5, 7] };
    expect(creationIssues(rolled).some((issue) => issue.startsWith('Role 1d6+2 de PV'))).toBe(
      false,
    );
  });
});

describe('armas conferidas com a tabela do livro (p. 36)', () => {
  // ARMA, CUSTO, MUNIÇÃO, RECARGA, DANO — como impresso no livro.
  const book: Record<string, [number, number | null, number | 'turn' | null, string]> = {
    revolver: [6, 6, 2, '1d6'],
    espingarda: [20, 9, 2, '1d6+3'],
    escopeta: [15, 2, 3, '2d6'],
    metralhadora: [1000, 1, 'turn', '3d6'],
    faca: [2, null, null, '1d3'],
  };

  it('preço, munição, recarga e dano batem com o livro', () => {
    for (const [key, [price, ammo, reload, damage]] of Object.entries(book)) {
      const weapon = SDS_WEAPONS.find((entry) => entry.key === key);
      expect(weapon, key).toBeDefined();
      expect([weapon!.price, weapon!.ammo, weapon!.reload, weapon!.damage], key).toEqual([
        price,
        ammo,
        reload,
        damage,
      ]);
    }
  });

  it('o Revólver dá 1d6 na ficha sem habilidade nem modificação', () => {
    const sheet = { ...createDefaultSdsSheet(), abilities: [] };
    const revolver = SDS_WEAPONS.find((entry) => entry.key === 'revolver')!;
    const entry: SdsWeaponEntry = {
      id: 'revolver-1',
      key: 'revolver',
      name: revolver.name,
      damage: revolver.damage,
      ammo: revolver.ammo,
      loaded: revolver.ammo ?? 0,
      mods: [],
      broken: false,
      notes: '',
    };
    expect(weaponDamage(sheet, entry)).toBe('1d6');
    expect(sdsPossessions({ ...sheet, weapons: [entry] })[0]!.detail).toContain('dano 1d6');
  });
});

describe('loja, montaria e duelo (regras usadas no site e no app)', () => {
  it('compra da loja tira o dinheiro e anota o item; recusa sem dinheiro', () => {
    const item = sdsShopItems()[0]!;
    const sheet = { ...createDefaultSdsSheet(), moneyCents: Math.round(item.price! * 100) };
    const bought = buyShopItem(sheet, item.name);
    expect(bought.moneyCents).toBe(0);
    expect(bought.equipment).toEqual([{ name: item.name, quantity: 1, notes: '' }]);
    expect(() => buyShopItem(bought, item.name)).toThrow('Dinheiro insuficiente');
    expect(addEquipment(bought, item.name).equipment[0]!.quantity).toBe(2);
  });

  it('montaria: Potência + Vigor até 3 pontos e vida 1d6+6 por Vigor', () => {
    let sheet = setMountPoints(createDefaultSdsSheet(), 'vigor', 2);
    sheet = setMountPoints(sheet, 'potencia', 1);
    expect(() => setMountPoints(sheet, 'potencia', 2)).toThrow('no máximo 3');
    const rolled = rollMountLife(sheet, () => 4);
    expect(rolled.mount.lifeRolls).toEqual([10, 10]);
    expect(rolled.mount.life).toBe(20);
    expect(setMountPoints(rolled, 'vigor', 1).mount.lifeRolls).toEqual([10]);
  });

  it('duelo: 2 cartas para cada um, 5 na mesa, troca só com as Cartas de Sina', () => {
    const plain = startDuel([], () => 1);
    expect([plain.mine.length, plain.theirs.length, plain.board.length, plain.shown]).toEqual([
      2, 2, 5, 3,
    ]);
    expect(swapDuelCard(plain, 0)).toBe(plain);
    const fate: SdsCard[] = [
      { rank: 14, suit: 'copas' },
      { rank: 14, suit: 'ouros' },
    ];
    const withFate = startDuel(fate, () => 1);
    expect(withFate.mine).toEqual(fate);
    expect(withFate.deck.some((card) => card.rank === 14 && card.suit === 'copas')).toBe(false);
    expect(swapDuelCard(withFate, 0).mine[0]).not.toEqual(fate[0]);
    const opened = advanceDuel(advanceDuel(withFate));
    expect(opened.shown).toBe(5);
    expect(advanceDuel(opened).revealed).toBe(true);
  });
});
