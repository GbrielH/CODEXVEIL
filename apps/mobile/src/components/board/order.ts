import type { BoardItem, BoxItem } from './items';

export interface BoardSection {
  /** Id da moldura; `soltos` para o que está fora de todas. */
  id: string;
  title: string;
  data: BoxItem[];
}

/** Cartões quase na mesma altura contam como uma linha, lida da esquerda para a direita. */
const ROW = 80;
const reading = (a: BoxItem, b: BoxItem) =>
  Math.round(a.y / ROW) - Math.round(b.y / ROW) || a.x - b.x || a.y - b.y;

/** O quadro livre em lista: cada moldura vira uma seção, na ordem de leitura do quadro. */
export function boardSections(items: readonly BoardItem[]): BoardSection[] {
  const boxes = items.filter((item): item is BoxItem => item.type !== 'arrow').sort(reading);
  const frames = boxes.filter((item) => item.type === 'frame');
  const inside = new Map<string, BoxItem[]>(frames.map((frame) => [frame.id, []]));
  const loose: BoxItem[] = [];
  for (const item of boxes) {
    if (item.type === 'frame') continue;
    const cx = item.x + item.w / 2;
    const cy = item.y + item.h / 2;
    // Moldura dentro de moldura: vale a menor.
    const home = frames
      .filter(
        (frame) =>
          cx >= frame.x && cx <= frame.x + frame.w && cy >= frame.y && cy <= frame.y + frame.h,
      )
      .sort((a, b) => a.w * a.h - b.w * b.h)[0];
    (home ? inside.get(home.id)! : loose).push(item);
  }
  return [
    ...frames.map((frame) => ({
      id: frame.id,
      title: (frame.type === 'frame' && frame.title.trim()) || 'Moldura sem título',
      data: inside.get(frame.id)!,
    })),
    ...(loose.length || !frames.length
      ? [{ id: 'soltos', title: frames.length ? 'Fora das molduras' : 'Cartões', data: loose }]
      : []),
  ];
}

/** Lugar livre logo abaixo de tudo, para o cartão criado pelo app não cair em cima de outro. */
export function freeSpot(items: readonly BoardItem[]): { x: number; y: number } {
  const boxes = items.filter((item): item is BoxItem => item.type !== 'arrow');
  if (!boxes.length) return { x: 0, y: 0 };
  return {
    x: Math.min(...boxes.map((box) => box.x)),
    y: Math.max(...boxes.map((box) => box.y + box.h)) + 40,
  };
}
