import { describe, expect, it } from 'vitest';
import { boardReleaseFields, edgePoint, parseBoardItems, type BoxItem } from './board-items';

describe('quadro livre', () => {
  it('descarta blocos desconhecidos e setas soltas', () => {
    const items = parseBoardItems([
      { id: 'a', type: 'note', x: 0, y: 0, w: 10, h: 10, color: 'neon', text: 'Oi' },
      { id: 'b', type: 'frame', x: 300, y: 0, w: 200, h: 200, title: 'Ato 1' },
      { id: 'c', type: 'arrow', from: 'a', to: 'b' },
      { id: 'd', type: 'arrow', from: 'a', to: 'sumiu' },
      { id: 'e', type: 'video' },
      'lixo',
      { id: 'f', type: 'image', path: '../segredo.png' },
    ]);
    expect(items.map((item) => item.id)).toEqual(['a', 'b', 'c']);
    expect(items[0]).toMatchObject({ w: 60, h: 60, color: 'amber' });
  });

  it('fala de NPC vira balão, com ramificações válidas, e é liberada com quem fala', () => {
    const items = parseBoardItems([
      {
        id: 's',
        type: 'speech',
        x: 0,
        y: 0,
        w: 300,
        h: 120,
        color: 'rose',
        speaker: 'Kuroda',
        text: 'Aceitam?',
        buttons: [
          { id: '1', label: 'Aceitaram', target: 'bloco:11111111-2222-4333-8444-555555555555' },
          { id: '2', label: 'Sem destino', target: '' },
        ],
      },
    ]);
    const speech = items[0] as BoxItem;
    expect(speech.buttons?.map((button) => button.label)).toEqual(['Aceitaram']);
    expect(boardReleaseFields(speech, items)).toEqual({
      title: 'Kuroda',
      body: 'Aceitam?',
      speechColor: 'rose',
    });
  });

  it('aceita imagens só da pasta de quadros', () => {
    const path = 'campaigns/00000000-0000-4000-8000-000000000000/boards/abc.webp';
    expect(parseBoardItems([{ id: 'i', type: 'image', path, x: 0, y: 0, w: 300, h: 200 }])).toEqual([
      { id: 'i', type: 'image', path, x: 0, y: 0, w: 300, h: 200 },
    ]);
  });

  it('guarda a Revelação do bloco liberado só com id válido', () => {
    const id = '11111111-2222-4333-8444-555555555555';
    const [kept, dropped] = parseBoardItems([
      { id: 'n', type: 'note', x: 0, y: 0, w: 100, h: 100, text: 'Pista', handoutId: id },
      { id: 'm', type: 'note', x: 0, y: 0, w: 100, h: 100, text: 'Pista', handoutId: 'x' },
    ]);
    expect(kept).toMatchObject({ handoutId: id });
    expect(dropped).not.toHaveProperty('handoutId');
  });

  it('liberar do quadro: título pela primeira linha ou pela moldura da imagem', () => {
    const path = 'campaigns/00000000-0000-4000-8000-000000000000/boards/abc.webp';
    const items = parseBoardItems([
      { id: 'f', type: 'frame', x: 0, y: 0, w: 500, h: 500, title: 'A mansão' },
      { id: 'i', type: 'image', path, x: 100, y: 100, w: 100, h: 100 },
      { id: 'o', type: 'image', path, x: 900, y: 900, w: 100, h: 100 },
      { id: 'n', type: 'note', x: 0, y: 0, w: 100, h: 100, text: '\nCarta rasgada\nAssinada por V.' },
    ]);
    const box = (id: string) => items.find((item) => item.id === id) as BoxItem;
    expect(boardReleaseFields(box('i'), items)).toEqual({ title: 'A mansão', body: '' });
    expect(boardReleaseFields(box('o'), items)).toEqual({ title: 'Imagem', body: '' });
    expect(boardReleaseFields(box('n'), items)).toEqual({
      title: 'Carta rasgada',
      body: 'Carta rasgada\nAssinada por V.',
    });
  });

  it('a seta encosta na borda do bloco', () => {
    expect(edgePoint({ id: 'a', x: 0, y: 0, w: 100, h: 50 }, { x: 500, y: 25 })).toEqual({ x: 100, y: 25 });
    expect(edgePoint({ id: 'a', x: 0, y: 0, w: 100, h: 100 }, { x: 50, y: -300 })).toEqual({ x: 50, y: 0 });
  });
});
