import { statSync } from 'node:fs';
import {
  CP_PLATE_COST,
  CP_VEHICLE_PHOTOS,
  CP_WEAPON_PHOTOS,
  cyberpunkSheetSchema,
  newVehicle,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { createElement, isValidElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { CpSheetApi } from './api';
import { VehicleCard } from './vehicle-card';
import { VehiclePlate } from './vehicle-plate';

const vehicle = {
  ...newVehicle({ name: 'Quadra Type-66', notes: 'Do Venn. Placa XUS-7108.' }),
  plate: 'XUS-7108',
  nickname: 'Fantasma',
  image: 'characters/00000000-0000-0000-0000-000000000000/veiculo-a.png',
};

/** Ficha de mentira: guarda o que `update` gravaria e os avisos mostrados. */
function table(money: number, canPlay = true) {
  const state = { sheet: cyberpunkSheetSchema.parse({ money, vehicles: [vehicle] }) };
  const notices: string[] = [];
  const api = {
    sheet: state.sheet,
    canPlay,
    busy: false,
    characterId: 'x',
    update: (change: (current: CyberpunkSheet) => CyberpunkSheet) => {
      state.sheet = change(state.sheet);
      return Promise.resolve(true);
    },
    run: (action: () => Promise<void>) => action(),
    notify: (_tone: string, title: string, text = '') => notices.push(`${title}|${text}`),
  } as unknown as CpSheetApi;
  return { state, notices, api };
}

/** Acha o clique do botão na árvore do componente, que não usa estado. */
function clickOf(node: ReactNode): (() => void) | undefined {
  if (Array.isArray(node)) return (node as ReactNode[]).map(clickOf).find(Boolean);
  if (!isValidElement<{ onClick?: () => void; children?: ReactNode }>(node)) return undefined;
  return node.props.onClick ?? clickOf(node.props.children);
}
const trade = async (setup: ReturnType<typeof table>, answer: boolean) => {
  const confirm = vi.fn(() => Promise.resolve(answer));
  clickOf(VehiclePlate({ vehicle, api: setup.api, confirm }))!();
  await new Promise((resolve) => setTimeout(resolve, 0));
  return confirm;
};

describe('trocar a placa pela ficha', () => {
  it('pergunta antes, cobra da ficha do momento e guarda a placa antiga', async () => {
    const setup = table(500);
    // Outro gasto entrou depois de a tela ser desenhada.
    setup.state.sheet = { ...setup.state.sheet, money: 300 };
    expect(await trade(setup, true)).toHaveBeenCalledOnce();
    const [after] = setup.state.sheet.vehicles;
    expect(setup.state.sheet.money).toBe(300 - CP_PLATE_COST);
    expect(after!.plate).not.toBe('XUS-7108');
    expect(after!.plates.map((item) => item.plate)).toEqual(['XUS-7108']);
    expect([after!.image, after!.notes, after!.name]).toEqual([
      vehicle.image,
      vehicle.notes,
      vehicle.name,
    ]);
    expect(setup.notices[0]).toContain(after!.plate);
  });

  it('cancelar ou não ter dinheiro não muda nada', async () => {
    const cancelled = table(500);
    const before = cancelled.state.sheet;
    await trade(cancelled, false);
    expect(cancelled.state.sheet).toBe(before);

    const poor = table(CP_PLATE_COST - 40);
    const same = poor.state.sheet;
    expect(await trade(poor, true)).not.toHaveBeenCalled();
    expect(poor.state.sheet).toBe(same);
    expect(poor.notices[0]).toContain('faltam 40eb');

    const spent = table(500);
    spent.state.sheet = { ...spent.state.sheet, money: 10 };
    const broke = spent.state.sheet;
    await trade(spent, true);
    expect(spent.state.sheet).toBe(broke);
    expect(spent.notices[0]).toContain('faltam 90eb');
  });
});

describe('card do veículo', () => {
  const html = (canPlay: boolean, shown = vehicle) =>
    renderToStaticMarkup(
      createElement(VehicleCard, {
        vehicle: shown,
        api: table(500, canPlay).api,
        photo: undefined,
        photoLoading: false,
        recipients: [{ id: 'b', name: 'Ragnar', isNpc: true }],
        confirm: () => Promise.resolve(false),
      }),
    );

  it('quem só vê a ficha lê tudo e não encontra nada para mudar', () => {
    const view = html(false);
    for (const text of ['Quadra Type-66', 'Fantasma', 'XUS-7108', 'Do Venn.'])
      expect(view).toContain(text);
    expect(view).not.toMatch(/<(button|input|textarea|select)/);
  });

  it('modelo do livro mostra a captura com legenda; pintado, volta o desenho', () => {
    const bike = newVehicle({ key: 'vehicle-superbike', name: 'Superbike' });
    const factory = html(false, bike);
    expect(factory).toContain('/cyberpunk/veiculos/superbike.webp');
    expect(factory).toContain('Na imagem: Yaiba Kusanagi CT-3X, de Cyberpunk 2077');
    const painted = html(false, { ...bike, look: { ...bike.look, color: '#1f56b0' } });
    expect(painted).toContain('data:image/svg+xml');
    expect(painted).not.toMatch(/webp|Na imagem/);
    expect(html(false)).not.toContain('Na imagem');
  });

  it('toda captura tem o arquivo no site, com até 80 KB', () => {
    for (const { src } of [...Object.values(CP_VEHICLE_PHOTOS), ...Object.values(CP_WEAPON_PHOTOS)])
      expect(statSync(`public${src}`).size, src).toBeLessThan(80 * 1024);
  });

  it('o dono tem apelido e notas em campos, e o modelo só como título', () => {
    const view = html(true);
    expect(view).toMatch(/<h3[^>]*>Quadra Type-66<\/h3>/);
    expect(view).not.toContain('value="Quadra Type-66"');
    for (const text of [
      'Apelido (opcional)',
      'Trocar a placa (100eb)',
      'Mudar o visual',
      'Passar para outra ficha',
      'Remover',
    ])
      expect(view).toContain(text);
  });
});
