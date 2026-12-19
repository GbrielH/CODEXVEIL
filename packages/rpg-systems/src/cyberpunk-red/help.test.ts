import { describe, expect, it } from 'vitest';
import { CP_SOLO_OPTIONS, CP_STATS, CP_ROLES, CP_SKILLS, CP_CYBERWARE_GROUPS } from './data';
import {
  abilityBudget,
  cpCyberwareGroupHelp,
  cpRoleHelp,
  cpSkillHelp,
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
      humanity: { current, permanentLoss: 0 },
    });
  it('troca a frase conforme a faixa e nunca mostra número', () => {
    const texts = [60, 50, 40, 25, 12, 3, -1].map((value) => humanitySign(sheet(value)));
    expect(texts[0]!.tone).toBe('calm');
    expect(texts[6]!.text).toContain('Cyberpsicose');
    expect(new Set(texts.map((item) => item.text)).size).toBe(7);
    for (const item of texts) expect(item.text).not.toMatch(/\d/);
  });
});

describe('texto do livro na leitura', () => {
  it('corrige erros do PDF e traduz os idiomas', () => {
    expect(fixCpBookText('Cada Cybeolho tem 3 slots')).toBe('Cada Cyberolho tem 3 slots');
    expect(fixCpBookText('Leste da Asia · Cantonese Chinese, English, Japanese')).toBe(
      'Leste da Asia · Cantonês, Inglês, Japonês',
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
