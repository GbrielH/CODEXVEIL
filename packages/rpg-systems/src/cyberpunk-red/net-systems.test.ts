import { describe, expect, it } from 'vitest';
import {
  addNetBranch,
  addNetContent,
  addNetFloor,
  canBranchFrom,
  moveNetFloor,
  netContent,
  netFloors,
  netLife,
  netOptions,
  netPaths,
  netSystemIssues,
  netSystemSummary,
  newNetFloor,
  parseNetSystem,
  removeNetFloor,
  updateNetContent,
  withNetLife,
  type CpNetSystemData,
} from './net-systems';
import { cpProgramSchema } from './books/pack';

const program = (key: string, className: string, ice: boolean, rez = 20) => ({
  key,
  name: key,
  data: cpProgramSchema.parse({
    class: className,
    ice,
    per: 6,
    spd: 6,
    atk: 6,
    def: 2,
    rez,
    page: 1,
  }),
});
const book = {
  programs: [
    program('hellhound', 'Antipessoal Black ICE', true),
    program('sword', 'Antiprograma Ataque', false, 0),
    program('imp', 'Demoníaco Black ICE', true),
  ],
};
const withFloors = (amount: number): CpNetSystemData => {
  let data = parseNetSystem({});
  for (let index = 0; index < amount; index += 1) data = addNetFloor(data, newNetFloor());
  return data;
};

describe('sistemas NET', () => {
  it('Black ICE vem do livro, sem programas comuns nem demônios na lista', () => {
    expect(netOptions(book, 'ice').map((item) => item.key)).toEqual(['hellhound']);
    expect(netContent(book, { kind: 'ice', key: 'sword' })).toBeNull();
    expect(netContent(book, { kind: 'ice', key: 'hellhound' })).toMatchObject({
      per: 6,
      spd: 6,
      atk: 6,
      def: 2,
      rez: 20,
      maxRez: 20,
    });
  });

  it('a DV vem da dificuldade, e só valem escolhas da lista', () => {
    expect(netContent(book, { kind: 'senha' }, 'avancada')).toMatchObject({ dv: 12 });
    expect(netContent(book, { kind: 'arquivo', dv: 0 })).toMatchObject({ dv: 0 });
    expect(netContent(book, { kind: 'senha', dv: 0 })).toBeNull();
    expect(netContent(book, { kind: 'senha', dv: 30 })).toBeNull();
    expect(netContent(book, { kind: 'controle', key: 'inventado' })).toBeNull();
    expect(netContent(book, { kind: 'controle', key: 'torreta' })).toMatchObject({ hp: 25 });
    expect(netContent(book, { kind: 'demonio', key: 'efreet' })).toMatchObject({ rez: 25 });
  });

  it('a REZ de agora fica entre 0 e a máxima', () => {
    const ice = netContent(book, { kind: 'ice', key: 'hellhound' })!;
    expect(netLife(withNetLife(ice, 99))).toBe(20);
    expect(netLife(withNetLife(ice, -3))).toBe(0);
    let data = addNetContent(withFloors(1), 'x', ice);
    expect(netFloors(data)[0]!.contents).toEqual([]);
    data = addNetContent(data, data.floors[0]!.id, ice);
    data = updateNetContent(data, ice.id, (item) => withNetLife(item, 7));
    expect(netLife(data.floors[0]!.contents[0]!)).toBe(7);
  });

  it('ramo só do segundo andar em diante, e sai junto com o andar', () => {
    let data = withFloors(4);
    expect(canBranchFrom(data, data.floors[0]!.id)).toBe(false);
    expect(addNetBranch(data, data.floors[0]!.id).branches).toEqual([]);
    data = addNetBranch(data, data.floors[1]!.id);
    expect(data.branches[0]!.floors).toHaveLength(1);
    expect(removeNetFloor(data, data.floors[1]!.id).branches).toEqual([]);
  });

  it('move o andar sem sair do caminho', () => {
    const data = withFloors(3);
    const [a, b, c] = data.floors.map((floor) => floor.id);
    expect(moveNetFloor(data, a!, -1).floors.map((floor) => floor.id)).toEqual([a, b, c]);
    expect(moveNetFloor(data, a!, 1).floors.map((floor) => floor.id)).toEqual([b, a, c]);
  });

  it('avisa o que foge do livro', () => {
    let data = withFloors(3);
    const put = (kind: 'demonio' | 'controle' | 'ice', key: string) => {
      data = addNetContent(data, data.floors[0]!.id, netContent(book, { kind, key })!);
    };
    put('controle', 'mini-drone');
    expect(netSystemIssues(data).join(' ')).toContain('Drones precisam de um demônio');
    put('demonio', 'imp');
    expect(netSystemIssues(data).join(' ')).toContain('1 demônio a cada 6 andares');
    for (let index = 0; index < 4; index += 1) put('ice', 'hellhound');
    expect(netSystemIssues(data).join(' ')).toContain('no máximo 3 Black ICE');
    expect(netSystemSummary(data)).toBe('3 andares · 1 nó de controle · 4 Black ICE · 1 demônio');
    data = addNetBranch(data, data.floors[1]!.id);
    expect(netSystemIssues(data).join(' ')).toContain('caminho mais longo');
  });

  it('sistema de 7 andares montado como no livro não tem aviso', () => {
    let data = withFloors(7);
    for (const floor of data.floors)
      data = addNetContent(data, floor.id, netContent(book, { kind: 'senha' })!);
    expect(netSystemIssues(data)).toEqual([]);
    expect(parseNetSystem(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });

  it('nomeia os andares pela profundidade, inclusive nos ramos', () => {
    let data = parseNetSystem({ floors: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] });
    data = addNetBranch(data, 'b');
    expect(
      netPaths(data).map((path) => [path.title, path.floors.map((item) => item.label)]),
    ).toEqual([
      ['Caminho principal', ['Andar 1', 'Andar 2', 'Andar 3']],
      ['Ramo A, que sai do andar 2', ['Ramo A, andar 3']],
    ]);
  });
});
