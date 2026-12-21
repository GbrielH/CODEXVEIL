import { describe, expect, it } from 'vitest';
import { CP_SOLO_OPTIONS, CP_STATS, CP_ROLES, CP_SKILLS, CP_CYBERWARE_GROUPS } from './data';
import {
  abilityBudget,
  cpCyberwareGroupHelp,
  cpRoleHelp,
  cpSkillHelp,
  CP_CULTURES,
  chromeCounts,
  CP_BODY_SPOTS,
  chromeItemImagePath,
  chromeRegion,
  chromeThumb,
  cpCultures,
  cultureIssues,
  humanityBand,
  humanityBandLosses,
  humanitySign,
  lifepathGroups,
  roleNotesText,
  soloLevel,
  soloLevelCost,
  splitCulture,
  statOutcomes,
  suggestedStats,
} from './help';
import { fixCpBookText } from './books/pack';
import { createDefaultCyberpunkSheet, cyberpunkSheetSchema } from './sheet';

const noPoints = { solo: {}, tech: {}, medtech: {} } as never;
const soloWith = (levels: Partial<Record<(typeof CP_SOLO_OPTIONS)[number], number>>) => ({
  solo: Object.fromEntries(
    CP_SOLO_OPTIONS.map((option) => [option, soloLevelCost(option, levels[option] ?? 0)]),
  ) as Record<(typeof CP_SOLO_OPTIONS)[number], number>,
  tech: { field: 0, upgrade: 0, fabrication: 0, invention: 0 },
  medtech: { surgery: 0, pharmaceuticals: 0, cryosystems: 0 },
});

describe('textos de ajuda do Cyberpunk RED', () => {
  it('tem texto para todo papel, perícia e grupo de cyberware', () => {
    for (const role of CP_ROLES) expect(cpRoleHelp[role].summary.length).toBeGreaterThan(10);
    for (const skill of CP_SKILLS) expect(cpSkillHelp[skill.key], skill.key).toBeTruthy();
    for (const group of CP_CYBERWARE_GROUPS) expect(cpCyberwareGroupHelp[group]).toBeTruthy();
  });

  it('a sugestão de STATs de cada papel soma 62, cada um entre 2 e 8', () => {
    for (const role of CP_ROLES) {
      const stats = suggestedStats(role);
      expect(
        CP_STATS.reduce((total, key) => total + stats[key], 0),
        role,
      ).toBe(62);
      expect(CP_STATS.every((key) => stats[key] >= 2 && stats[key] <= 8)).toBe(true);
    }
  });

  it('mostra a conta dos valores que os STATs geram', () => {
    const stats = { ...createDefaultCyberpunkSheet().stats, body: 7, will: 6, move: 6, luck: 5 };
    const [hp, serious, death, move] = statOutcomes(stats);
    expect(hp!.value).toBe('45');
    expect(serious!.value).toBe('abaixo de 23 PV');
    expect(death!.value).toBe('7');
    expect(move!.value).toBe('12 m por turno');
  });
});

describe('habilidade do Solo: o custo mostrado é o que a validação conta', () => {
  it('Deflexão 1 + Reação 1 + Ponto fraco 1 fecham os 4 pontos do posto 4', () => {
    const abilities = soloWith({ deflection: 1, initiative: 1, weakness: 1 });
    expect(abilityBudget('solo', abilities, 4)).toEqual({ total: 4, spent: 4, left: 0 });
    expect(soloLevel('deflection', abilities.solo.deflection)).toBe(1);
  });
  it('conta o que sobra e o que passa', () => {
    expect(abilityBudget('solo', soloWith({ precision: 1 }), 4)!.left).toBe(1);
    expect(abilityBudget('solo', soloWith({ fumble: 1, initiative: 1 }), 4)!.left).toBe(-1);
    expect(
      abilityBudget(
        'tech',
        { ...soloWith({}), tech: { field: 4, upgrade: 2, fabrication: 0, invention: 0 } },
        4,
      ),
    ).toEqual({ total: 8, spent: 6, left: 2 });
    expect(abilityBudget('exec', noPoints, 4)).toBeNull();
  });
  it('pontos gravados fora de degrau contam pelo degrau alcançado', () => {
    // 1 ponto em Deflexão (antes da correção) não compra nível nenhum.
    expect(soloLevel('deflection', 1)).toBe(0);
  });
  it('junta os campos guiados da habilidade num texto', () => {
    expect(roleNotesText('exec', { company: 'Arasaka', team: ' Kenji ' })).toBe(
      'Empresa e cargo: Arasaka\nSua equipe: Kenji',
    );
  });
});

describe('Humanidade em sinais, sem número', () => {
  const sheet = (current: number) =>
    cyberpunkSheetSchema.parse({
      ...createDefaultCyberpunkSheet(),
      stats: { ...createDefaultCyberpunkSheet().stats, emp: 6 },
      humanity: { current, permanentLoss: 0, log: [] },
    });
  it('troca a frase conforme a faixa e nunca mostra número', () => {
    // EMP 6: folga de 20; depois, 40 pontos de caminho até zerar.
    const texts = [60, 40, 30, 19, 11, 4, 1, -1].map((value) => humanitySign(sheet(value)));
    expect(texts[0]!.text).toBe('Você se sente você mesmo.');
    expect(texts[1]!.text).toBe('Você se sente você mesmo.');
    expect(texts[7]!.text).toContain('Cyberpsicose');
    expect(new Set(texts.map((item) => item.text)).size).toBe(7);
    for (const item of texts) expect(item.text).not.toMatch(/\d/);
  });
  it('pacote padrão de qualquer papel não dá sintoma; "rostos distantes" só com meia estrada', () => {
    // O pacote mais pesado perde 16 (Fixer); o Solo e o Netrunner, 14, com EMP a partir de 4.
    for (const emp of [4, 5, 6, 7, 8]) {
      const start = emp * 10;
      expect(
        humanityBand({
          stats: { emp } as never,
          humanity: { current: start - 16, permanentLoss: 0, log: [] },
        }),
      ).toBe(0);
      const losses = humanityBandLosses(emp);
      expect(losses[0]).toBe(21);
      // "Rostos distantes" (faixa 2) pede metade ou mais do caminho inteiro até zerar.
      expect(losses[1]! / start).toBeGreaterThanOrEqual(0.5);
    }
    expect(humanityBandLosses(5)).toEqual([21, 35, 41, 46, 49]);
    expect(humanityBandLosses(8)).toEqual([21, 50, 62, 71, 77]);
  });
  it('EMP baixa também passa pelas faixas antes da cyberpsicose', () => {
    // EMP 2: 20 de Humanidade, folga de 10; antes a folga de 20 escondia todas as faixas.
    expect(humanityBandLosses(2)).toEqual([11, 15, 17, 19, 20]);
    expect(humanityBandLosses(3)).toEqual([16, 23, 26, 28, 30]);
    const at = (current: number) =>
      humanityBand({
        stats: { emp: 2 } as never,
        humanity: { current, permanentLoss: 0, log: [] },
      });
    expect(at(10)).toBe(0);
    expect(at(8)).toBe(1);
    expect(at(1)).toBe(4);
    expect(at(0)).toBe(5);
  });
  it('terapia devolve à faixa neutra quem tem até 10 peças com perda', () => {
    // Teto: EMP × 10 − 2 por peça; com 10 peças, a perda que fica é 20, dentro da folga.
    expect(
      humanityBand({
        stats: { emp: 5 } as never,
        humanity: { current: 30, permanentLoss: 0, log: [] },
      }),
    ).toBe(0);
  });
});

describe('texto do livro na leitura', () => {
  it('corrige erros do PDF e traduz os idiomas', () => {
    expect(fixCpBookText('Cada Cybeolho tem 3 slots')).toBe('Cada Cyberolho tem 3 slots');
    expect(fixCpBookText('Leste da Asia · Cantonese Chinese, English, Japanese')).toBe(
      'Leste da Ásia · Cantonês, Inglês, Japonês',
    );
    expect(fixCpBookText('Micro Video')).toBe('Micro Vídeo');
    expect(fixCpBookText('Asia Pop')).toBe('Ásia Pop');
    expect(fixCpBookText('Bohemio')).toBe('Boêmio');
    // Os nomes da tabela do livro batem com a lista sem livro.
    for (const raw of [
      'America do Norte · English',
      'Oeste Europeu · English',
      'Leste Europeu · English',
      'Médio Oriente/Norte-Africano · English',
      'Africa Sub-Sahariana · English',
      'Sul da Asia · English',
      'Sudeste da Asia · English',
      'Leste da Asia · English',
      'América Central/Sul · English',
      'Oceania/Ilhas do Pacífico · English',
    ])
      expect(CP_CULTURES.map((item) => item.region)).toContain(
        splitCulture(fixCpBookText(raw)).region,
      );
    expect(splitCulture('Leste da Asia · Cantonês, Inglês')).toEqual({
      region: 'Leste da Asia',
      languages: ['Cantonês', 'Inglês'],
    });
  });
  it('agrupa o lifepath por assunto e põe as perguntas do papel no fim', () => {
    const table = (key: string, scope = 'geral') => ({ key, name: key, data: { scope } });
    const groups = lifepathGroups(
      [table('geral-46-origens'), table('geral-50-familia'), table('solo-56-tipo', 'solo')],
      'Solo',
    );
    expect(groups.map((group) => group.title)).toEqual([
      'Origem e jeito',
      'Família e infância',
      'Do seu papel (Solo)',
    ]);
  });
});

describe('origem e idioma por lista', () => {
  it('sem livro usa a lista própria; com livro, a tabela', () => {
    expect(cpCultures([])).toHaveLength(10);
    const tables = [
      {
        key: 'geral-46-origens-culturais',
        data: { options: [{ text: 'Leste da Ásia · Japonês, Coreano' }] },
      },
    ];
    expect(cpCultures(tables)).toEqual([
      { region: 'Leste da Ásia', languages: ['Japonês', 'Coreano'] },
    ]);
    expect(cultureIssues(cpCultures(tables), 'Leste da Ásia', 'Coreano')).toEqual([]);
    expect(cultureIssues(cpCultures(tables), 'Leste da Ásia', 'Português')[0]).toContain('idioma');
    expect(cultureIssues(cpCultures(tables), '', '')[0]).toContain('origem');
  });
});

describe('cromo no corpo', () => {
  const piece = (id: string, key: string, group: string, extra: object = {}) =>
    ({
      id,
      key,
      name: key,
      group,
      humanityLost: 0,
      gives: 0,
      uses: 1,
      base: '',
      paired: false,
      flesh: false,
      host: '',
      skill: '',
      sp: 0,
      maxSp: 0,
      active: false,
      text: '',
      ...extra,
    }) as never;
  it('cada peça comum cai na região esperada (lentes nos olhos, nunca na mão)', () => {
    const cyberware = [
      piece('a', 'lentes-de-contato-mutativas', 'fashionware'),
      piece('b', 'techcabelo', 'fashionware'),
      piece('c', 'tatuagem-luminosa', 'fashionware'),
      piece('d', 'link-neural', 'neuralware'),
      piece('e', 'soquete-para-chipware', 'neuralware', { host: 'd', base: 'link-neural' }),
      piece('f', 'chip-de-habilidade', 'neuralware', { host: 'e', base: 'soquete-para-chipware' }),
      piece('g', 'cyberolho', 'cyberoptics'),
      piece('h', 'antiofuscante', 'cyberoptics', { host: 'g', base: 'cyberolho', paired: true }),
      piece('i', 'conjunto-de-cyberaudio', 'cyberaudio'),
      piece('j', 'matriz-de-sensores', 'borgware', { host: 'i', base: 'conjunto-de-cyberaudio' }),
      piece('k', 'cyberperna', 'cyberlimbs'),
      piece('l', 'protecao-reforcada', 'cyberlimbs', { host: 'k', base: 'limb' }),
      piece('m', 'wolvers', 'cyberlimbs', { flesh: true }),
      piece('n', 'lamina-embutida', 'cyberlimbs', { flesh: true }),
      piece('o', 'empunhadura-subdermica', 'cyberlimbs', { base: 'link-neural', flesh: true }),
      piece('p', 'armadura-subdermica', 'external', { sp: 11, maxSp: 11 }),
      piece('q', 'filtros-nasais', 'internal'),
      piece('r', 'frame-linear-implantado-beta', 'borgware'),
      piece('s', 'algo-novo', 'nao-existe'),
      piece('t', 'cyberdeck', 'cyberlimbs', { base: 'cyberbraco' }),
    ];
    const sheet = { cyberware };
    const regions = Object.fromEntries(
      cyberware.map((item: { key: string }) => [item.key, chromeRegion(sheet, item as never)]),
    );
    expect(regions).toEqual({
      'lentes-de-contato-mutativas': 'eyes',
      techcabelo: 'neural',
      'tatuagem-luminosa': 'skin',
      'link-neural': 'neural',
      'soquete-para-chipware': 'neural',
      'chip-de-habilidade': 'neural',
      cyberolho: 'eyes',
      antiofuscante: 'eyes',
      'conjunto-de-cyberaudio': 'ears',
      'matriz-de-sensores': 'ears',
      cyberperna: 'legs',
      'protecao-reforcada': 'legs',
      wolvers: 'arms',
      'lamina-embutida': 'legs',
      'empunhadura-subdermica': 'arms',
      'armadura-subdermica': 'skin',
      'filtros-nasais': 'internal',
      'frame-linear-implantado-beta': 'borg',
      'algo-novo': 'other',
      cyberdeck: 'arms',
    });
    expect(chromeThumb(sheet, cyberware[0]!)).toBe('lentes-mutativas');
    expect(chromeThumb(sheet, cyberware[19]!)).toBe('cyberdeck');
    expect(chromeThumb(sheet, cyberware[11]!)).toBe('cyberperna');
    const counts = chromeCounts(sheet);
    expect(counts.eyes).toBe(3);
    expect(counts.other).toBe(1);
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(cyberware.length);
  });
});

describe('bordas do mapa do corpo', () => {
  const limb = (key: string, extra: Record<string, unknown> = {}) =>
    ({ id: key, key, name: key, group: 'cyberlimbs', ...extra }) as never;
  it('cobertura de membro sem membro escolhido vai para o membro que a ficha tem', () => {
    const cover = limb('cobertura-de-plastico', { base: 'limb' });
    expect(chromeRegion({ cyberware: [limb('cyberperna'), cover] }, cover)).toBe('legs');
    expect(chromeRegion({ cyberware: [limb('cyberbraco'), cover] }, cover)).toBe('arms');
    // Opção de perna solta (base cyberperna) fica nas pernas antes de instalar.
    const skates = limb('patins-embutidos', { base: 'cyberperna' });
    expect(chromeRegion({ cyberware: [skates] }, skates)).toBe('legs');
  });
  it('"Outros" tem ponto no corpo e Ouvidos usam a imagem de cyberáudio', () => {
    expect(CP_BODY_SPOTS.other.anchors.length).toBeGreaterThan(0);
    expect(chromeItemImagePath('item-da-casa', 'cyberaudio')).toBe(
      '/cyberpunk/cromos/conjunto-de-cyberaudio.webp',
    );
    expect(chromeItemImagePath('item-da-casa', 'internal')).toBeNull();
  });
});
