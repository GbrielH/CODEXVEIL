import { describe, expect, it } from 'vitest';
import { maskHumanity } from './help';
import { gmSetHumanity, humanityAccount } from './humanity';
import { humanityMax, installCyberware } from './rules';
import { parseCyberpunkSheet } from './sheet';
import { revertBody, transferBody } from './vessel';

/** Kalleb: EMP 5, dois implantes que custaram Humanidade e um que não custou. */
const kalleb = parseCyberpunkSheet({
  stats: { emp: 5 },
  humanity: { current: 36 },
  cyberware: [
    { id: 'link', name: 'Link Neural', group: 'neuralware', humanityLost: 1 },
    { id: 'olhos', name: 'Lentes Mutativas', group: 'fashionware', humanityLost: 0 },
    { id: 'plugs', name: 'Plugs de Interface', group: 'neuralware', humanityLost: 1 },
  ],
});

describe('Humanidade do mestre', () => {
  it('50 − 2 − 2 = 46; a peça sem perda não conta; a terapia para no teto', () => {
    const account = humanityAccount(kalleb);
    expect(account.parts.map((part) => part.value)).toEqual([50, -2, -2]);
    expect(account.parts.reduce((sum, part) => sum + part.value, 0)).toBe(account.max);
    expect(account).toMatchObject({ book: 46, max: 46, manual: false, therapy: 10, locked: 4 });
    expect(account.free).toEqual(['Lentes Mutativas']);
  });

  it('borgware tira 4', () => {
    const sheet = parseCyberpunkSheet({
      stats: { emp: 5 },
      cyberware: [{ id: 'b', name: 'Borg', group: 'borgware', humanityLost: 14 }],
    });
    expect(humanityAccount(sheet)).toMatchObject({ book: 46, max: 46 });
  });

  it('valor manual prevalece, diz de onde veio e volta ao cálculo', () => {
    const manual = gmSetHumanity(kalleb, { max: 40 }, 'Trauma', 'x');
    expect(humanityMax(manual)).toBe(40);
    expect(humanityAccount(manual)).toMatchObject({ manual: true, book: 46, max: 40, therapy: 4 });
    expect(manual.humanity.log[0]!.text).toBe('máxima 46 → 40 (definida à mão) · Trauma');
    const item = {
      key: 'novo',
      name: 'Novo',
      data: { group: 'neuralware', text: '', gives: 0, uses: 0 },
    } as never;
    expect(humanityMax(installCyberware(manual, item, 3))).toBe(40);
    const back = gmSetHumanity(manual, { max: null }, 'Engano', 'x');
    expect(humanityMax(back)).toBe(46);
  });

  it('a atual nunca passa da máxima; sem motivo nada muda', () => {
    expect(gmSetHumanity(kalleb, { max: 30 }, 'Queda', 'x').humanity.current).toBe(30);
    expect(gmSetHumanity(kalleb, { current: 99 }, 'Cura', 'x').humanity.current).toBe(46);
    expect(gmSetHumanity(kalleb, { max: 30 }, '  ')).toBe(kalleb);
    expect(gmSetHumanity(kalleb, { max: null }, 'Nada')).toBe(kalleb);
  });

  it('devolve a perda permanente que o mestre tinha tirado', () => {
    const lost = { ...kalleb, humanity: { ...kalleb.humanity, permanentLoss: 6 } };
    expect(humanityMax(lost)).toBe(40);
    expect(humanityMax(gmSetHumanity(lost, { clearPermanent: true }, 'Cura', 'x'))).toBe(46);
  });

  it('a ficha do jogador não leva a máxima manual', () => {
    const manual = gmSetHumanity(kalleb, { max: 41 }, 'Trauma', 'x');
    expect(maskHumanity(manual).humanity.maxOverride ?? null).toBeNull();
    expect(JSON.stringify(maskHumanity(manual))).not.toMatch(/\b41\b/);
  });

  it('corpo projetado usa a conta nova; desfazer traz a máxima manual de volta', () => {
    const manual = gmSetHumanity(kalleb, { max: 40 }, 'Trauma', 'x');
    const moved = transferBody(manual, { name: 'Corpo', sheet: kalleb, hp: null }).sheet;
    expect(humanityMax(moved)).toBe(50);
    expect(humanityMax(revertBody(moved, { sheet: manual, hp: null }).sheet)).toBe(40);
  });
});
