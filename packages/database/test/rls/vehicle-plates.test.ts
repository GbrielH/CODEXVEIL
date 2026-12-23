// Só o teste cruza os pacotes: a troca de placa do módulo de regras tem de passar pelo gatilho.
import {
  changePlate,
  cyberpunkSheetSchema,
  plateOf,
  updateVehicle,
} from '../../../rpg-systems/src/cyberpunk-red';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addMember } from '../support/fixtures';
import { TestDatabase, admin, type TestUser } from '../support/pglite';

interface SavedVehicle {
  [field: string]: unknown;
  id: string;
}
interface SavedSheet {
  [field: string]: unknown;
  vehicles: SavedVehicle[];
}

let db: TestDatabase;
let gm: TestUser;
let ana: TestUser;
let bia: TestUser;
let campaignId: string;
let anaId: string;
let biaId: string;

/** Como o aplicativo de antes desta rodada grava: sem placa, apelido nem visual. */
const oldCar = {
  id: 'v1',
  key: 'moto',
  name: 'Superbike',
  cost: 100,
  notes: 'Vermelha',
  image: '',
};
const newCar = {
  ...oldCar,
  nickname: 'Trovão',
  plate: 'NOA-0942',
  plates: [{ plate: 'AAA-0001', at: '2026-12-22T10:00:00.000Z', cost: 100 }],
  look: { color: '#111111', emblem: 'arasaka', plain: false },
};

const create = (user: TestUser, name: string, system = 'cyberpunk-red', campaign?: string) =>
  db.as(user, (s) =>
    s.one<{ id: string }>(
      `insert into public.characters (name, system_id, campaign_id, sheet)
       values ($1, $2, $3, '{"money": 500}') returning id`,
      [name, system, campaign ?? null],
    ),
  );
const save = (user: TestUser, id: string, sheet: unknown) =>
  db.as(user, (s) =>
    s.query(`update public.characters set sheet = $2 where id = $1`, [id, JSON.stringify(sheet)]),
  );
const read = async (id: string) =>
  (
    await db.as(admin, (s) =>
      s.one<{ sheet: SavedSheet }>(`select sheet from public.characters where id = $1`, [id]),
    )
  ).sheet;
const garage = async (id: string) => (await read(id)).vehicles;

beforeAll(async () => {
  db = await TestDatabase.create();
  gm = await db.createUser('mestre-placa@example.com');
  ana = await db.createUser('ana-placa@example.com');
  bia = await db.createUser('bia-placa@example.com');
  campaignId = (
    await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.campaigns (name, system_id) values ('Mesa', 'cyberpunk-red') returning id`,
      ),
    )
  ).id;
  await addMember(db, campaignId, ana);
  await addMember(db, campaignId, bia);
  anaId = (await create(ana, 'Ana', 'cyberpunk-red', campaignId)).id;
  biaId = (await create(bia, 'Bia', 'cyberpunk-red', campaignId)).id;
});
beforeEach(async () => {
  // Lista vazia primeiro: cada caso começa com o veículo gravado do zero.
  await save(ana, anaId, { money: 500, vehicles: [] });
  await save(ana, anaId, { money: 500, vehicles: [newCar] });
});
afterAll(async () => {
  await db.close();
});

describe('placa, apelido e visual do veículo', () => {
  it('app antigo grava sem os campos novos e nada se perde', async () => {
    const other = { ...oldCar, id: 'v2', name: 'Iate' };
    await save(ana, anaId, { money: 400, vehicles: [other, { ...oldCar, notes: 'Azul' }] });
    // A ordem e a edição dele valem; o veículo que não tinha placa segue sem ela até a leitura.
    expect(await garage(anaId)).toEqual([other, { ...newCar, notes: 'Azul' }]);
    expect((await read(anaId)).money).toBe(400);
  });

  it('cliente novo muda apelido, visual e limpa os dois', async () => {
    const look = { color: '#ff0000', emblem: '', plain: true };
    await save(ana, anaId, { vehicles: [{ ...newCar, nickname: 'Raio', look }] });
    expect(await garage(anaId)).toEqual([{ ...newCar, nickname: 'Raio', look }]);
    const plain = { color: '', emblem: '', plain: false };
    await save(ana, anaId, { vehicles: [{ ...newCar, nickname: '', look: plain }] });
    expect(await garage(anaId)).toEqual([{ ...newCar, nickname: '', look: plain }]);
  });

  it('a troca de placa do módulo de regras passa, com o histórico', async () => {
    const at = '2026-12-22T22:00:00.000Z';
    const change = changePlate(
      cyberpunkSheetSchema.parse(await read(anaId)),
      'v1',
      at,
      () => 'XYZ-1234',
    );
    if (!change.ok) throw new Error(change.reason);
    await save(ana, anaId, change.sheet);
    const saved = await read(anaId);
    expect(saved.money).toBe(400);
    expect(saved.vehicles).toMatchObject([
      { plate: 'XYZ-1234', plates: [newCar.plates[0], { plate: 'NOA-0942', at, cost: 100 }] },
    ]);
  });

  it('a placa não muda sozinha quando a ficha inteira volta sem ela', async () => {
    // A leitura dá placa a quem vem sem: sem o gatilho, esta gravação trocaria a placa de graça.
    const parsed = cyberpunkSheetSchema.parse({ money: 500, vehicles: [oldCar] });
    expect(parsed.vehicles[0]!.plate).toBe(plateOf(oldCar));
    expect(parsed.vehicles[0]!.plate).not.toBe(newCar.plate);
    await save(ana, anaId, parsed);
    expect(await garage(anaId)).toMatchObject([{ plate: newCar.plate, plates: newCar.plates }]);
    // Nem apagar o histórico mantendo a placa.
    await save(ana, anaId, { vehicles: [{ ...newCar, plates: [] }] });
    expect(await garage(anaId)).toEqual([newCar]);
  });

  it('veículo de antes das placas ganha a dele na primeira gravação', async () => {
    await save(ana, anaId, { vehicles: [] });
    await save(ana, anaId, { vehicles: [{ ...oldCar, notes: 'Placa KUR-0077. Preto.' }] });
    const parsed = cyberpunkSheetSchema.parse(await read(anaId));
    await save(ana, anaId, updateVehicle(parsed, 'v1', { notes: 'Preto.' }));
    expect(await garage(anaId)).toMatchObject([{ plate: 'KUR-0077', notes: 'Preto.' }]);
  });

  it('tirar o veículo tira mesmo, e a lista vazia continua lista', async () => {
    await save(ana, anaId, { vehicles: [] });
    expect(await garage(anaId)).toEqual([]);
  });

  it('transferir leva placa, histórico, apelido e visual, e o app antigo do novo dono não os apaga', async () => {
    const { id } = await db.as(ana, (s) =>
      s.one<{ id: string }>(`select public.transfer_vehicle($1, 'v1', $2) as id`, [anaId, biaId]),
    );
    expect(await garage(anaId)).toEqual([]);
    expect(await garage(biaId)).toEqual([{ ...newCar, id }]);
    await save(bia, biaId, { money: 10, vehicles: [{ ...oldCar, id }] });
    expect(await garage(biaId)).toEqual([{ ...newCar, id }]);
  });

  it('ficha de outro sistema com uma lista "vehicles" passa sem mudança', async () => {
    const { id } = await create(ana, 'Outra', 'dnd5e');
    await save(ana, id, { vehicles: [newCar] });
    await save(ana, id, { vehicles: [oldCar] });
    expect(await garage(id)).toEqual([oldCar]);
  });
});
