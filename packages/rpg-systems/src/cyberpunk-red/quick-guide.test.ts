import { describe, expect, it } from 'vitest';
import { CP_QUICK_GUIDE, cpGuideText, searchCpGuide } from './quick-guide';

describe('Guia rápido do Cyberpunk RED', () => {
  it('tem os nove cartões pedidos, na ordem', () => {
    expect(CP_QUICK_GUIDE.map((card) => card.title)).toEqual([
      'Combate à distância',
      'Corpo a corpo',
      'Turno, dano e ferimento',
      'Trauma Team',
      'Netrunning',
      'Veículos e Reputação',
      'Lesões críticas',
      'Humanidade e cyberpsicose',
      'Economia dos edinhos',
    ]);
  });
  it('toda tabela tem linhas do tamanho do cabeçalho', () => {
    for (const card of CP_QUICK_GUIDE)
      for (const block of card.blocks)
        if (block.type === 'tabela')
          for (const row of block.rows)
            expect(row.length, `${card.key}: ${block.title}`).toBe(block.head.length);
  });
  it('as lesões cobrem de 2 a 12 no corpo e na cabeça', () => {
    const tables = CP_QUICK_GUIDE.find((card) => card.key === 'lesoes')!.blocks.filter(
      (block) => block.type === 'tabela',
    );
    expect(tables).toHaveLength(2);
    for (const table of tables)
      expect(table.rows.map((row) => Number(row[0]))).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
  it('a busca ignora acento e acha pelo apelido', () => {
    expect(searchCpGuide('lesao critica').map((card) => card.key)).toContain('lesoes');
    expect(searchCpGuide('hacker').map((card) => card.key)).toEqual(['netrunning']);
    expect(searchCpGuide('')).toHaveLength(9);
    expect(searchCpGuide('dragão vermelho')).toHaveLength(0);
  });
  it('não cita personagem nem campanha', () => {
    const all = CP_QUICK_GUIDE.map(cpGuideText).join('\n');
    expect(all).not.toMatch(/Kuroda|Smasher|Marta|Rocco|Maleta/);
  });
});
