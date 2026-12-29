import { describe, expect, it } from 'vitest';
import {
  campaignPlace,
  createUnsavedWork,
  destinationHref,
  groupedDestinations,
  mainDestinations,
  type CampaignNavInfo,
} from './campaign-nav';

const info = (values: Partial<CampaignNavInfo> = {}): CampaignNavInfo => ({
  name: 'A Ponte',
  systemId: 'dnd5e',
  isGm: false,
  characterId: 'vega',
  sessionId: 's1',
  ...values,
});
const keys = (value: CampaignNavInfo) => [
  ...mainDestinations(value).map((item) => item.key),
  ...groupedDestinations(value).flatMap((group) => group.items.map((item) => item.key)),
];

describe('acampamento da campanha', () => {
  it('aparece para mestre e jogadores somente no Som das Seis', () => {
    for (const isGm of [true, false]) {
      const campaign = info({ systemId: 'som-das-seis', isGm, characterId: null });
      expect(keys(campaign).filter((key) => key === 'acampamento')).toHaveLength(1);
      expect(keys(info({ isGm }))).not.toContain('acampamento');
      expect(keys(info({ systemId: 'assimilacao', isGm }))).not.toContain('acampamento');
      expect(destinationHref('acampamento', 'c1', campaign)).toBe('/campanha/c1/acampamento');
    }
  });

  it('reconhece a tela aberta pela rota', () => {
    expect(campaignPlace(['(app)', 'campanha', '[id]', 'acampamento'], { id: 'c1' })).toEqual({
      campaignId: 'c1',
      current: 'acampamento',
      detail: false,
    });
  });
});

describe('rascunhos da campanha', () => {
  it('mantém o aviso até o último formulário sair', () => {
    const work = createUnsavedWork();
    expect(work.hasUnsavedWork()).toBe(false);
    const first = work.register();
    const second = work.register();
    first();
    first();
    expect(work.hasUnsavedWork()).toBe(true);
    second();
    expect(work.hasUnsavedWork()).toBe(false);
  });

  it('preserva o rascunho do Jogo ao abrir o Mapa e voltar', async () => {
    const game = createUnsavedWork();
    const map = createUnsavedWork();
    const saved = game.register();
    let questions = 0;
    const confirm = () => {
      questions += 1;
      return Promise.resolve(true);
    };

    expect(await game.canLeave(confirm)).toBe(true);
    expect(game.hasUnsavedWork()).toBe(true);
    expect(await map.canLeave(confirm)).toBe(true);
    expect(questions).toBe(1);
    expect(await game.canLeave(confirm)).toBe(true);
    expect(questions).toBe(2);
    saved();
    expect(await game.canLeave(confirm)).toBe(true);
    expect(questions).toBe(2);
  });

  it('consulta só a aba que vai sair e mantém o registro da aba oculta', async () => {
    const work = createUnsavedWork();
    const initiative = work.register('combate');
    const scene = work.register('cena');
    const cancel = () => Promise.resolve(false);

    expect(await work.canLeave(cancel, 'grupo')).toBe(true);
    expect(await work.canLeave(cancel, 'cena')).toBe(false);
    expect(work.hasUnsavedWork('cena')).toBe(true);
    scene();
    expect(await work.canLeave(cancel, 'cena')).toBe(true);
    expect(await work.canLeave(cancel)).toBe(false);
    initiative();
    expect(await work.canLeave(cancel)).toBe(true);
  });

  it('abre uma confirmação por vez mesmo com vários formulários', async () => {
    const work = createUnsavedWork();
    work.register();
    work.register();
    let questions = 0;
    let answer: (value: boolean) => void = () => {};
    const confirm = () => {
      questions += 1;
      return new Promise<boolean>((resolve) => {
        answer = resolve;
      });
    };

    const first = work.canLeave(confirm);
    expect(await work.canLeave(confirm)).toBe(false);
    expect(questions).toBe(1);
    answer(true);
    expect(await first).toBe(true);
    expect(work.hasUnsavedWork()).toBe(true);
  });

  it('avisa ao registrar e limpar sem repetir a limpeza', () => {
    const work = createUnsavedWork();
    const changes: boolean[] = [];
    const unsubscribe = work.subscribe(() => changes.push(work.hasUnsavedWork()));
    const old = work.register();
    old();
    const current = work.register();
    old();
    unsubscribe();
    current();
    expect(changes).toEqual([true, false, true]);
    expect(work.hasUnsavedWork()).toBe(false);
  });
});

describe('campaignPlace', () => {
  const at = (path: string, params: Record<string, string>) =>
    campaignPlace(['(app)', ...path.split('/')], params);

  it('reconhece as telas da campanha', () => {
    expect(at('campanha/[id]', { id: 'c' })).toEqual({
      campaignId: 'c',
      current: 'inicio',
      detail: false,
    });
    expect(at('campanha/[id]/mapa', { id: 'c' })?.current).toBe('mapa');
    expect(at('campanha/[id]/item/[itemId]', { id: 'c' })).toMatchObject({
      current: 'biblioteca',
      detail: true,
    });
  });

  it('só segue a ficha e a sessão abertas de dentro da campanha', () => {
    expect(at('personagem/[id]', { id: 'vega' })).toBeNull();
    expect(at('personagem/[id]', { id: 'vega', campanha: 'c' })?.current).toBe('ficha');
    expect(at('sessao/[id]', { id: 's1', campanha: 'c' })?.current).toBe('sessao');
  });

  it('fica de fora de criar campanha, criar personagem e das abas', () => {
    expect(at('campanha/nova', {})).toBeNull();
    expect(at('personagem/novo', { campanha: 'c' })).toBeNull();
    expect(at('(tabs)/campanhas', {})).toBeNull();
  });
});

describe('destinos', () => {
  it('nenhuma função some nem se repete, para jogador e mestre', () => {
    const player = keys(info());
    expect([...player].sort()).toEqual(
      [
        'inicio',
        'ficha',
        'jogo',
        'mapa',
        'sessao',
        'revelacoes',
        'dados',
        'biblioteca',
        'guia',
        'anotacoes',
        'momentos',
      ].sort(),
    );
    const gm = keys(info({ isGm: true, characterId: null }));
    expect(new Set(gm).size).toBe(gm.length);
    expect(gm).toEqual(expect.arrayContaining(['quadro', 'convites', 'configuracoes', 'sessao']));
    expect(gm).not.toContain('ficha');
  });

  it('sem personagem ou sem sessão, não oferece porta que não abre', () => {
    const empty = keys(info({ characterId: null, sessionId: null }));
    expect(empty).not.toContain('ficha');
    expect(empty).not.toContain('sessao');
  });

  it('a barra nunca passa de quatro destinos mais o "Mais"', () => {
    expect(mainDestinations(info())).toHaveLength(4);
    expect(mainDestinations(info({ isGm: true }))).toHaveLength(4);
  });

  it('leva a campanha junto para a ficha e a sessão', () => {
    expect(destinationHref('ficha', 'c', info())).toBe('/personagem/vega?campanha=c');
    expect(destinationHref('sessao', 'c', info())).toBe('/sessao/s1?campanha=c');
    expect(destinationHref('inicio', 'c', info())).toBe('/campanha/c');
    expect(destinationHref('mapa', 'c', info())).toBe('/campanha/c/mapa');
  });
});
