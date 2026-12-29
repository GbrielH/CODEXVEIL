import { describe, expect, it } from 'vitest';
import { guideCardText, searchGuide } from '../quick-guide';
import { CP_QUICK_GUIDE } from './quick-guide';

const CARDS = CP_QUICK_GUIDE.cards;
const searchCpGuide = (query: string) => searchGuide(CARDS, query);

describe('Guia rápido do Cyberpunk RED', () => {
  it('tem os onze cartões na ordem, com a defesa nos dois cartões de combate', () => {
    expect(CARDS.map((card) => card.title)).toEqual([
      'Como funciona um teste',
      'Turno, dano e ferimento',
      'Combate à distância e defesa contra tiros',
      'Corpo a corpo e defesa contra golpes',
      'PV, Sorte, armadura e recuperação',
      'Trauma Team',
      'Netrunning',
      'Veículos e Reputação',
      'Lesões críticas',
      'Humanidade e cyberpsicose',
      'Economia dos edinhos',
    ]);
  });
  it('toda tabela tem linhas do tamanho do cabeçalho', () => {
    for (const card of CARDS)
      for (const block of card.blocks)
        if (block.type === 'tabela')
          for (const row of block.rows)
            expect(row.length, `${card.key}: ${block.title}`).toBe(block.head.length);
  });
  it('as lesões cobrem de 2 a 12 no corpo e na cabeça', () => {
    const tables = CARDS.find((card) => card.key === 'lesoes')!.blocks.filter(
      (block) => block.type === 'tabela',
    );
    expect(tables).toHaveLength(2);
    for (const table of tables)
      expect(table.rows.map((row) => Number(row[0]))).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
  it('a busca mostra primeiro o cartão que responde à dúvida', () => {
    expect(searchCpGuide('teste')[0]?.key).toBe('testes');
    expect(searchCpGuide('dificuldade')[0]?.key).toBe('testes');
    expect(searchCpGuide('ajudar')[0]?.key).toBe('testes');
    expect(searchCpGuide('turno')[0]?.key).toBe('turno');
    expect(searchCpGuide('defesa')[0]?.key).toBe('distancia');
    expect(searchCpGuide('esquiva')[0]?.key).toBe('distancia');
    expect(searchCpGuide('escudo')[0]?.key).toBe('distancia');
    expect(searchCpGuide('defesa contra tiros')[0]?.key).toBe('distancia');
    expect(searchCpGuide('defesa contra golpes')[0]?.key).toBe('corpo-a-corpo');
    expect(searchCpGuide('bloquear')[0]?.key).toBe('corpo-a-corpo');
    expect(searchCpGuide('contra-ataque')[0]?.key).toBe('corpo-a-corpo');
    expect(searchCpGuide('arremessar')[0]?.key).toBe('corpo-a-corpo');
    expect(searchCpGuide('sorte')[0]?.key).toBe('recursos');
    expect(searchCpGuide('armadura')[0]?.key).toBe('recursos');
    expect(searchCpGuide('cura')[0]?.key).toBe('recursos');
    expect(searchCpGuide('descanso')[0]?.key).toBe('recursos');
  });
  it('mantém a defesa no índice de combate e nos dois destinos da busca', () => {
    const combat = CARDS.filter((card) => card.section === 'combate');
    expect(combat.map((card) => card.key)).toEqual([
      'turno',
      'distancia',
      'corpo-a-corpo',
      'lesoes',
    ]);
    expect(CARDS.some((card) => card.key === 'defesa')).toBe(false);
    const defense = combat.filter((card) => card.title.includes('defesa'));
    expect(defense.map((card) => card.key)).toEqual(['distancia', 'corpo-a-corpo']);
    expect(searchCpGuide('defesa').slice(0, 2)).toEqual(defense);
  });
  it('mantém as regras de proteção e o exemplo de esquiva junto dos tiros', () => {
    const card = CARDS.find((entry) => entry.key === 'distancia')!;
    const text = guideCardText(card);
    for (const term of [
      'Desviar de bala',
      'Exemplo de uma esquiva',
      'Se acertar, quanto a armadura segura?',
      'Cobertura',
      'Escudo balístico',
      'Recarregar',
    ]) {
      expect(text).toContain(term);
    }
  });
  it('resume custo, teste e efeito das manobras de corpo a corpo', () => {
    const card = CARDS.find((entry) => entry.key === 'corpo-a-corpo')!;
    const table = card.blocks
      .filter((block) => block.type === 'tabela')
      .find((block) => block.title === 'O que dá para fazer no corpo a corpo');
    expect(table?.head).toEqual(['Manobra', 'Custo', 'Teste', 'Efeito']);
    expect(table?.rows.map((row) => row[0])).toEqual([
      'Desviar de um golpe',
      'Bloquear com escudo balístico',
      'Agarrar',
      'Escapar de um agarrão',
      'Estrangular',
      'Derrubar',
      'Arremessar um objeto',
      'Atacar com Artes Marciais',
      'Contra-atacar com a Contra-Queda do judô',
    ]);
    expect(table?.note).toContain('contra-ataque automático');
    expect(guideCardText(card)).toContain('DEX + Evasão + 1d10');
  });
  it('os três exemplos de busca encontram cartões', () => {
    const examples = CP_QUICK_GUIDE.examples.split(',').map((query) => query.trim());
    expect(examples).toHaveLength(3);
    expect(examples).toContain('defesa');
    for (const query of examples) {
      expect(query).not.toBe('');
      expect(searchCpGuide(query).length, query).toBeGreaterThan(0);
    }
  });
  it('a busca ignora acento e acha pelo apelido', () => {
    expect(searchCpGuide('lesao critica').map((card) => card.key)).toContain('lesoes');
    expect(searchCpGuide('hacker').map((card) => card.key)).toEqual(['netrunning']);
    expect(searchCpGuide('')).toHaveLength(CARDS.length);
    expect(searchCpGuide('dragão vermelho')).toHaveLength(0);
  });
  it('não cita personagem nem campanha', () => {
    const all = CARDS.map(guideCardText).join('\n');
    expect(all).not.toMatch(/Kuroda|Smasher|Marta|Rocco|Maleta/);
  });
});
