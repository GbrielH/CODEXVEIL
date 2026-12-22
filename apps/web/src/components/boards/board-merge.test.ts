import { describe, expect, it } from 'vitest';
import type { BoardItem, NoteItem } from './board-items';
import { catchUp, mergeBoard, sameBoard, type BoardNews } from './board-merge';

const note = (id: string, extra: Partial<NoteItem> = {}): NoteItem => ({
  id,
  type: 'note',
  x: 0,
  y: 0,
  w: 200,
  h: 140,
  color: 'amber',
  text: id,
  ...extra,
});
const arrow = (from: string, to: string): BoardItem => ({
  id: `${from}-${to}`,
  type: 'arrow',
  from,
  to,
});

describe('mergeBoard', () => {
  it('traz o cartão novo e a mudança de fora quando nada mudou aqui', () => {
    const base = [note('a')];
    const remote = [note('a', { text: 'novo' }), note('b')];
    expect(mergeBoard(base, base, remote)).toEqual(remote);
  });

  it('junta campo a campo: eu movo, o outro reescreve', () => {
    const merged = mergeBoard(
      [note('a')],
      [note('a', { x: 50 })],
      [note('a', { text: 'reescrito' })],
    );
    expect(merged).toEqual([note('a', { x: 50, text: 'reescrito' })]);
  });

  it('no mesmo campo, vence a tela', () => {
    const merged = mergeBoard([note('a')], [note('a', { x: 5 })], [note('a', { x: 9 })]);
    expect(merged[0]).toMatchObject({ x: 5 });
  });

  it('respeita quem apagou, dos dois lados, e o que foi criado aqui', () => {
    const base = [note('a'), note('b'), note('c')];
    const local = [note('b'), note('c'), note('meu')];
    const remote = [note('a'), note('c')];
    expect(mergeBoard(base, local, remote).map((item) => item.id)).toEqual(['c', 'meu']);
  });

  it('não perde o cartão que eu editava quando o outro o apaga', () => {
    const merged = mergeBoard([note('a')], [note('a', { text: 'editando' })], []);
    expect(merged).toEqual([note('a', { text: 'editando' })]);
  });

  it('tira a seta que ficou sem ponta e o campo que eu limpei', () => {
    const base = [note('a', { locked: true }), note('b'), arrow('a', 'b')];
    const local = [note('a', { locked: undefined }), note('b'), arrow('a', 'b')];
    expect(mergeBoard(base, local, [note('a', { locked: true, text: 'z' })])).toEqual([
      note('a', { text: 'z' }),
    ]);
  });

  it('refaz o histórico: o desfazer não ressuscita nem apaga o que veio de fora', () => {
    // Antes de eu mover "a" (já salvo na base) e antes de "b" chegar de fora.
    const undo = mergeBoard([note('a', { x: 80 })], [note('a')], [note('a', { x: 80 }), note('b')]);
    expect(undo).toEqual([note('a'), note('b')]);
  });

  it('compara sem ligar para a ordem das chaves nem para `undefined`', () => {
    const { id, ...rest } = note('a');
    expect(sameBoard([{ ...rest, id }], [note('a', { locked: undefined })])).toBe(true);
    expect(sameBoard([note('a')], [note('a', { x: 1 })])).toBe(false);
  });
});

describe('catchUp', () => {
  const news = (before: BoardItem[], remote: BoardItem[]): BoardNews => ({
    before,
    remote,
    next: null,
  });

  it('a gravação que esperou na fila leva junto o que chegou de fora', () => {
    const seen = news([], []);
    const mine = [note('a', { x: 50 })];
    seen.next = news([note('a')], [note('a'), note('api')]);
    seen.next.next = news(
      [note('a'), note('api')],
      [note('a'), note('api', { text: 'mudou' }), note('api2')],
    );
    expect(catchUp(mine, seen)).toEqual([
      note('a', { x: 50 }),
      note('api', { text: 'mudou' }),
      note('api2'),
    ]);
  });

  it('sem novidade depois, grava a lista como está', () => {
    const mine = [note('a', { x: 50 })];
    expect(catchUp(mine, news([note('a')], [note('a'), note('b')]))).toBe(mine);
  });

  it('cartão criado, gravado e apagado aqui não volta', () => {
    const seen = news([], []);
    seen.next = news([note('a'), note('meu')], [note('a'), note('meu'), note('api')]);
    expect(catchUp([note('a')], seen)).toEqual([note('a'), note('api')]);
  });
});
