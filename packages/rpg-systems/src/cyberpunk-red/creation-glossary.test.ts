import { describe, expect, it } from 'vitest';
import { buildCpBook } from './books/pack';
import { buildCpCatalog, type CpCartLine } from './creation';
import {
  cpCatalogDescription,
  cpCreationHint,
  cpDeckPicker,
  cpExplain,
  cpPurchasePreview,
} from './creation-glossary';
import { createDefaultCyberpunkSheet } from './sheet';

const gear = (key: string, name: string, type: string, other: Record<string, unknown> = {}) => ({
  kind: 'cp_gear',
  key,
  name,
  data: { type, cost: 100, ...other },
});
const book = buildCpBook([
  gear('gear-lanterna', 'Lanterna', 'gear', { text: 'Ilumina o caminho.' }),
  gear('weapon-teste', 'Rifle de teste', 'weapon', {
    weapon: {
      mode: 'ranged',
      skill: 'shoulder-arms',
      damage: '5d6',
      hands: 2,
      conceal: false,
      magazine: 25,
      ammo: 'Rifle',
      rof: 1,
    },
    text: 'Requer BODY 11 para usar.',
  }),
  gear('armor-teste', 'Colete', 'armor', {
    armor: { sp: 13, penalty: 2, hp: 0 },
  }),
  gear('ammo-municao-anti-blindagem', 'Munição Anti Blindagem', 'ammo'),
  gear('gear-cyberdeck', 'Cyberdeck', 'gear'),
  gear('hardware-dna-lock', 'DNA Lock', 'hardware', { slots: 2 }),
  gear('vehicle-teste', 'Carro', 'vehicle', {
    sdp: 50,
    text: 'Assentos: 4. Combate: 20 MOVE. Narrativa: 100 MPH/ 161 KPH.',
  }),
  {
    kind: 'cp_program',
    key: 'armor',
    name: 'Armor',
    data: { class: 'Defensor', slots: 1, cost: 50, rez: 7 },
  },
  {
    kind: 'cp_cyberware',
    key: 'cyberolho',
    name: 'Cyberolho',
    data: {
      group: 'cyberoptics',
      humanity: 17,
      dice: '5d6',
      cost: 100,
      gives: 3,
      uses: 0,
      text: 'Humanidade −17 (5d6 em jogo). Olho artificial.',
    },
  },
  {
    kind: 'cp_cyberware',
    key: 'dartgun',
    name: 'Dartgun',
    data: {
      group: 'cyberoptics',
      humanity: 0,
      costsHumanity: true,
      cost: 100,
      uses: 3,
      base: 'cyberolho',
    },
  },
]);

const sheet = createDefaultCyberpunkSheet();
const preview = (key: string, options: Partial<CpCartLine> = {}) =>
  cpPurchasePreview(book, sheet, { kind: 'cp_gear', key, quantity: 1, ...options });

describe('explicações na criação', () => {
  it('explica programas, alimentação e moradia junto do nome', () => {
    expect(cpExplain('Armor')).toContain('armadura contra dano cerebral');
    expect(cpExplain('Sword')).toContain('espada contra defesas da rede');
    expect(cpExplain('Kibble (primeiro mês grátis)')).toContain('ração barata');
    expect(cpExplain('Good Prepak')).toContain('refeições prontas');
    expect(cpExplain('Conapt corporativo')).toContain('apartamento');
    expect(cpExplain('Living on The Street in a Vehicle')).toContain('dentro de um veículo');
  });

  it('explica os 15 programas disponíveis para compra', () => {
    for (const name of [
      'Eraser',
      'See Ya',
      'Speedy Gonzalvez',
      'Worm',
      'Armor',
      'Flak',
      'Shield',
      'Banhammer',
      'Sword',
      'DeckKRASH',
      'Hellbolt',
      'Nervescrub',
      'Poison Flatline',
      'Superglue',
      'Vrizzbolt',
    ]) {
      expect(cpExplain(name)).toMatch(/\(.+\)/);
    }
  });

  it('explica papéis, equipamentos, implantes, habilidades e termos de rede', () => {
    for (const name of [
      'Rockerboy',
      'Solo',
      'Netrunner',
      'Tech',
      'Medtech',
      'Media',
      'Lawman',
      'Exec',
      'Fixer',
      'Cybertecnologia',
      'Upgrade',
      'Radio Scanner/Music Player',
      'Cyberdeck',
      'Fashionware',
      'Neuralware',
      'Borgware',
      'Chipware',
      'Black ICE',
      'Techscanner',
      'Range Upgrade',
    ]) {
      expect(cpExplain(name)).not.toBe(name);
    }
  });

  it('respeita palavras inteiras e não grava a explicação no nome', () => {
    expect(cpExplain('Armadura e espada')).toBe('Armadura e espada');
    expect(cpExplain('Armorjack')).not.toContain('dano cerebral');
    expect(cpExplain('Techscanner')).not.toContain('inventor');
    expect(cpExplain('Sword e Sword').match(/espada contra/g)).toHaveLength(1);
    expect(cpExplain(cpExplain('Kibble'))).toBe(cpExplain('Kibble'));
    expect(cpCreationHint('Uma ideia em português.')).toBe('');
    expect(cpCreationHint('Ripperdoc')).toContain('cirurgião');
    expect(book.programs[0]?.name).toBe('Armor');
  });
});

describe('confirmação pública da compra', () => {
  it('separa benefício e prejuízo e usa a frase padrão', () => {
    const result = preview('gear-lanterna');
    expect(result.gain).toContain('Ilumina');
    expect(result.loss).toBe('nada além do dinheiro');
    expect(result.message).toContain('Você ganha:');
    expect(result.message).toContain('Você perde: nada além do dinheiro');
  });

  it('separa dano, mãos, ocultação e qualidade da arma', () => {
    const result = cpPurchasePreview(
      book,
      sheet,
      { kind: 'cp_gear', key: 'weapon-teste', quantity: 1 },
      null,
      'ruim',
    );
    expect(result.gain).toContain('5d6');
    expect(result.gain).not.toContain('duas mãos');
    expect(result.loss).toContain('duas mãos');
    expect(result.loss).toContain('Não pode esconder');
    expect(result.loss).toContain('travar');
    expect(result.loss).toContain('11');
  });

  it('informa a penalidade da armadura e preserva a peça equipada', () => {
    const result = preview('armor-teste', { detail: 'body' });
    expect(result.gain).toContain('Proteção 13');
    expect(result.loss).toContain('−2');
    const equipped = {
      ...sheet,
      armor: {
        ...sheet.armor,
        body: { name: 'Colete antigo', sp: 9, maxSp: 9, penalty: 0 },
      },
    };
    const another = cpPurchasePreview(book, equipped, {
      kind: 'cp_gear',
      key: 'armor-teste',
      quantity: 1,
      detail: 'body',
    });
    expect(another.loss).toContain('inventário');
    expect(equipped.armor.body.name).toBe('Colete antigo');
  });

  it('mostra o lote e a restrição da munição', () => {
    const result = preview('ammo-municao-anti-blindagem', { detail: 'Rifle', quantity: 2 });
    expect(result.gain).toContain('20 unidades');
    expect(result.loss).toContain('cartuchos de espingarda');
    expect(result.loss).toContain('Rifle');
  });

  it('separa o nome do modelo da capacidade sem trocar os valores da compra', () => {
    expect(cpDeckPicker(undefined).options).toEqual([
      { value: 'padrao', label: 'Padrão' },
      { value: 'ruim', label: 'Má qualidade' },
      { value: 'excelente', label: 'Excelente' },
    ]);
    expect(cpDeckPicker(undefined).hint).toContain('7 slots');
    expect(cpDeckPicker('padrao').hint).toContain('7 slots');
    expect(cpDeckPicker('ruim').hint).toContain('5 slots');
    expect(cpDeckPicker('excelente').hint).toContain('9 slots');
  });

  it('distingue espaços oferecidos pelo modelo e espaços consumidos', () => {
    expect(preview('gear-cyberdeck', { detail: 'ruim' }).gain).toContain('5 espaços');
    expect(preview('gear-cyberdeck', { detail: 'excelente' }).gain).toContain('9 espaços');
    expect(preview('hardware-dna-lock').loss).toContain('2 espaços');
    const program = preview('armor', { kind: 'cp_program' });
    expect(program.gain).toContain('dano cerebral');
    expect(program.loss).toContain('1 espaço');
    expect(program.loss).toContain('não tem');
    expect(program.loss).toContain('uma cópia');
  });

  it('mostra a resistência e a capacidade do veículo', () => {
    const result = preview('vehicle-teste');
    expect(result.gain).toContain('50');
    expect(result.gain).toContain('4 lugares');
    expect(result.loss).toBe('nada além do dinheiro');
  });

  it('não revela o custo numérico nem os dados de Humanidade', () => {
    const result = preview('cyberolho', { kind: 'cp_cyberware' });
    expect(result.loss).toContain('Custa Humanidade');
    expect(result.gain).toContain('3 espaços');
    expect(result.message).not.toMatch(/17|5d6/);
    const eye = buildCpCatalog(book).find((item) => item.key === 'cyberolho');
    expect(eye).toBeDefined();
    expect(cpCatalogDescription(eye!)).not.toMatch(/17|5d6/);
  });

  it('aceita o aviso sem número recebido pelo jogador e respeita a classe médica', () => {
    const hidden = preview('dartgun', { kind: 'cp_cyberware' });
    expect(hidden.loss).toContain('Custa Humanidade');
    expect(hidden.loss).toContain('3 espaços');
    expect(hidden.loss).toContain('Cyberolho');
    const medical = preview('cyberolho', { kind: 'cp_cyberware', grade: 'medica' });
    expect(medical.message).not.toContain('Custa Humanidade');
    expect(medical.message).not.toMatch(/17|5d6/);
    expect(medical.loss).toContain('Não aceita armas');
  });

  it('mantém os avisos de instalação sem repassar valores privados', () => {
    const result = cpPurchasePreview(
      book,
      sheet,
      { kind: 'cp_cyberware', key: 'dartgun', quantity: 1 },
      {
        installed: 1,
        needs: null,
        blocked: null,
        duplicate: 'Já existe uma peça igual.',
        danger: null,
        lines: ['Humanidade −17 (5d6 em jogo).', 'Vai no olho direito: 3 espaços ocupados.'],
      },
    );
    expect(result.loss).toContain('Já existe');
    expect(result.loss).toContain('olho direito');
    expect(result.message).not.toMatch(/17|5d6/);
  });
});
