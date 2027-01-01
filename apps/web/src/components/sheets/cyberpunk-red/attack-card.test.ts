import {
  afterAttack,
  attackOptions,
  buildCpBook,
  computeCyberpunkDerived,
  cyberpunkSheetSchema,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { CpSheetApi } from './api';
import { AttackCard, afterRoll, type CpSituation } from './play-tab';

describe('Arma escolhida na aba Jogo', () => {
  it('volta com a segunda arma selecionada mesmo depois do último tiro', () => {
    const gun = {
      mode: 'ranged',
      skill: 'handgun',
      damage: '2d6',
      ammo: 'Pistola Pesada',
      range: 'pistol',
    };
    const start = cyberpunkSheetSchema.parse({
      weapons: [
        { ...gun, name: 'Primeira', magazine: 12, loaded: 12 },
        { ...gun, name: 'Segunda', magazine: 7, loaded: 1 },
      ],
    });
    const selected = attackOptions(start)[1]!;
    const sheet = afterAttack(start, selected, 1);
    const derived = computeCyberpunkDerived(sheet);
    const api = {
      sheet,
      derived,
      book: buildCpBook([]),
      hp: derived.maxHp,
      luck: null,
      canPlay: true,
      busy: false,
    } as unknown as CpSheetApi;
    const situation: CpSituation = {
      dv: 0,
      modifier: 0,
      luck: 0,
      penalty: true,
      active: [],
      secret: false,
      attackId: selected.id,
    };
    const html = renderToStaticMarkup(
      createElement(AttackCard, {
        api,
        situation: afterRoll(situation),
        onSituation: () => undefined,
      }),
    );
    expect(html).toContain('Segunda (2d6) · sem munição');
    expect(html).toContain('0/7 balas');
    expect(html).toContain('Recarregar');
    expect(html).toContain('Faltam balas');
    expect(html).toContain('Primeira (2d6)');
  });
});
