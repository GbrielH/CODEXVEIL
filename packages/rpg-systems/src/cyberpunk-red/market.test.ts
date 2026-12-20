import { describe, expect, it } from 'vitest';
import {
  acquireItem,
  buildCpBook,
  catalogMatches,
  chromePurchaseCheck,
  createDefaultCyberpunkSheet,
  removalNote,
} from './index';

const chrome = (key: string, name: string, data: Record<string, unknown>) => ({
  kind: 'cp_cyberware' as const,
  key,
  name,
  data: {
    group: 'neuralware',
    cost: 500,
    dice: '1d6',
    humanity: 3,
    install: 'clinica',
    uses: 1,
    ...data,
  },
});
const book = buildCpBook([
  chrome('link-neural', 'Link Neural', { gives: 5 }),
  chrome('soquete-para-chipware', 'Soquete para Chipware', { base: 'link-neural' }),
  chrome('chip-de-memoria', 'Chip de Memória', { install: '' }),
  chrome('sandevistan', 'Sandevistan', { base: 'link-neural' }),
  chrome('kerenzikov', 'Kerenzikov', { base: 'link-neural' }),
  chrome('cyberolho', 'Cyberolho', { group: 'cyberoptics', gives: 3 }),
  chrome('dartgun', 'Dartgun', { group: 'cyberoptics', base: 'cyberolho', uses: 3 }),
  chrome('antiofuscante', 'Antiofuscante', {
    group: 'cyberoptics',
    base: 'cyberolho',
    paired: true,
    install: 'loja',
  }),
  chrome('cyberbraco', 'Cyberbraço', { group: 'cyberlimbs', gives: 4, install: 'hospital' }),
]);
const base = () => ({ ...createDefaultCyberpunkSheet(), money: 99999 });
const buy = (sheet: ReturnType<typeof base>, key: string, detail?: string) =>
  acquireItem(sheet, book, {
    kind: 'cp_cyberware',
    key,
    quantity: 1,
    ...(detail ? { detail } : {}),
  });

describe('loja de cromo', () => {
  it('barra a opção sem base e aponta a peça que falta', () => {
    const check = chromePurchaseCheck(base(), book, { key: 'sandevistan' })!;
    expect(check.blocked).toMatch(/Link Neural antes/);
    expect(check.needs).toEqual({ key: 'link-neural', name: 'Link Neural' });
  });
  it('proíbe o segundo speedware e o duplicado', () => {
    let sheet = buy(buy(base(), 'link-neural'), 'sandevistan');
    expect(chromePurchaseCheck(sheet, book, { key: 'sandevistan' })!.blocked).toMatch(/speedware/);
    expect(chromePurchaseCheck(sheet, book, { key: 'kerenzikov' })!.blocked).toMatch(/Sandevistan/);
    expect(chromePurchaseCheck(sheet, book, { key: 'link-neural' })!.blocked).toMatch(/já está/);
    expect(chromePurchaseCheck(sheet, book, { key: 'link-neural' })!.installed).toBe(1);
    sheet = buy(sheet, 'soquete-para-chipware');
    expect(chromePurchaseCheck(sheet, book, { key: 'chip-de-memoria' })!.blocked).toBeNull();
  });
  it('o Chip de Memória vai num soquete, um chip por soquete', () => {
    const sheet = buy(buy(buy(base(), 'link-neural'), 'soquete-para-chipware'), 'chip-de-memoria');
    expect(sheet.cyberware.at(-1)!.host).toBe(sheet.cyberware[1]!.id);
    const full = chromePurchaseCheck(sheet, book, { key: 'chip-de-memoria' })!;
    expect(full.blocked).toMatch(/Cada Soquete/);
    expect(full.needs?.key).toBe('soquete-para-chipware');
  });
  it('mostra os espaços ocupados e o local da cirurgia', () => {
    const sheet = buy(base(), 'cyberolho', 'direito');
    const check = chromePurchaseCheck(sheet, book, { key: 'dartgun' })!;
    expect(check.blocked).toBeNull();
    expect(check.lines.join(' ')).toMatch(/Cyberolho \(direito\): ocupa 3 espaços; ficam 3 de 3/);
    expect(check.lines.join(' ')).toMatch(/Clínica.*incluída no preço/);
    expect(chromePurchaseCheck(buy(sheet, 'dartgun'), book, { key: 'dartgun' })!.blocked).toMatch(
      /Sem espaço livre: Cyberolho/,
    );
  });
  it('peça em par precisa dos dois lados', () => {
    const one = buy(base(), 'cyberolho');
    expect(chromePurchaseCheck(one, book, { key: 'antiofuscante' })!.blocked).toMatch(/dois/);
    const two = buy(base(), 'cyberolho', 'par');
    expect(two.cyberware.map((piece) => piece.side)).toEqual(['direito', 'esquerdo']);
    expect(chromePurchaseCheck(two, book, { key: 'antiofuscante' })!.blocked).toBeNull();
    expect(chromePurchaseCheck(two, book, { key: 'cyberolho' })!.blocked).toMatch(/lugar para 2/);
  });
  it('lado ocupado é barrado; o segundo membro pega o lado livre', () => {
    const sheet = buy(base(), 'cyberbraco', 'esquerdo');
    expect(
      chromePurchaseCheck(sheet, book, { key: 'cyberbraco', detail: 'esquerdo' })!.blocked,
    ).toMatch(/esquerdo já tem/);
    expect(buy(sheet, 'cyberbraco').cyberware.at(-1)!.side).toBe('direito');
  });
  it('liga as opções órfãs quando a base chega', () => {
    const orphan = {
      ...base(),
      cyberware: [
        {
          ...buy(buy(base(), 'link-neural'), 'sandevistan').cyberware[1]!,
          id: 'c9',
          host: '',
        },
      ],
    };
    const check = chromePurchaseCheck(orphan, book, { key: 'link-neural' })!;
    expect(check.lines.join(' ')).toMatch(/esperando esta base: Sandevistan/);
    const linked = buy(orphan, 'link-neural');
    expect(linked.cyberware.find((piece) => piece.id === 'c9')!.host).toBe(linked.cyberware[1]!.id);
  });
  it('EMP 0 barra o jogador e só avisa o mestre', () => {
    const sheet = { ...base(), humanity: { ...base().humanity, current: 5 } };
    const player = chromePurchaseCheck(sheet, book, { key: 'cyberolho' })!;
    expect(player.blocked).toMatch(/não aguenta/);
    expect(player.blocked).not.toMatch(/\d/);
    const gm = chromePurchaseCheck(sheet, book, { key: 'cyberolho' }, { gm: true })!;
    expect(gm.blocked).toBeNull();
    expect(gm.danger).toMatch(/cyberpsicose/);
  });
  it('remoção traz DV, tempo e o membro clonado', () => {
    const arm = removalNote({ key: 'cyberbraco' }, book);
    expect(arm.limb).toBe(true);
    expect(arm.text).toMatch(/DV17, 4 horas/);
    expect(arm.text).toMatch(/1\.000eb/);
    expect(arm.text).toMatch(/clonado/);
    expect(removalNote({ key: 'chip-de-memoria' }, book).text).toMatch(/Ação/);
  });
  it('busca ignora acento, plural e acha por grupo e sinônimo', () => {
    const item = (name: string, groupLabel: string, text = '') => ({
      name,
      groupLabel,
      text,
      facts: '',
    });
    expect(catalogMatches(item('Cyberolho', 'Cyberware: Cyberóptica'), 'olhos')).toBe(true);
    expect(catalogMatches(item('Lâmina Embutida', 'Cyberware: Cybermembros'), 'laminas')).toBe(
      true,
    );
    expect(catalogMatches(item('Frame Linear', 'Cyberware: Borgware'), 'borgware')).toBe(true);
    expect(catalogMatches(item('Agente', 'Equipamento'), 'celular')).toBe(true);
    expect(catalogMatches(item('Agente', 'Equipamento'), 'sandevistan')).toBe(false);
  });
});
