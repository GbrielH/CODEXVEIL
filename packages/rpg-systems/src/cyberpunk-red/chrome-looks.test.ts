import { describe, expect, it } from 'vitest';
import {
  CP_CHROME_IMAGE_KEYS,
  CP_CHROME_LOOKS,
  chromeImagePath,
  chromeLook,
  chromeQuickPrompt,
  cyberpunkImagePrompt,
} from './chrome-looks';
import { createDefaultCyberpunkSheet, type CpCyberware } from './sheet';

const piece = (key: string, name: string, group = 'cyberlimbs'): CpCyberware =>
  ({
    id: `c-${key}`,
    key,
    name,
    group,
    humanityLost: 7,
    host: '',
    text: '',
  }) as unknown as CpCyberware;

describe('imagens do cromo', () => {
  it('as chaves não se repetem', () => {
    expect(new Set(CP_CHROME_IMAGE_KEYS).size).toBe(CP_CHROME_IMAGE_KEYS.length);
    // Os 96 cyberwares do livro importado (conferido no banco em 20/12): todos com imagem.
    expect(CP_CHROME_IMAGE_KEYS).toHaveLength(96);
  });

  it('item sem imagem própria (ex.: chave que não é do livro) cai na miniatura da categoria', () => {
    expect(chromeImagePath('cyberbraco')).toBe('/cyberpunk/cromos/cyberbraco.webp');
    expect(chromeImagePath('chip-de-memoria')).toBe('/cyberpunk/cromos/chip-de-memoria.webp');
    expect(chromeImagePath('item-da-casa')).toBeNull();
  });
});

describe('cromo na foto do personagem', () => {
  it('cromo interno ou neural não gera prompt; o visível gera, para pôr e para tirar', () => {
    expect(chromeQuickPrompt(piece('kerenzikov', 'Kerenzikov', 'neuralware'), 'add')).toBeNull();
    expect(chromeLook({ key: 'cyberbraco', side: 'esquerdo' })).toMatch(/no lado esquerdo$/);
    for (const key of ['techcabelo', 'guelras', 'armadura-subdermica', 'malha-subdermica'])
      expect(chromeLook({ key })).not.toBeNull();
    expect(chromeLook(piece('filtros-nasais', 'Filtros Nasais', 'internal'))).toBeNull();
    const add = chromeQuickPrompt(piece('cyberbraco', 'Cyberbraço'), 'add')!;
    expect(add).toContain('foto anexada');
    expect(add).toContain('adicione um braço cibernético');
    const remove = chromeQuickPrompt(piece('cyberbraco', 'Cyberbraço'), 'remove')!;
    expect(remove).toContain('remova um braço cibernético');
    expect(remove).toContain('parte natural');
  });

  it('o prompt padrão traz o cromo visível e nada de Humanidade', () => {
    const sheet = createDefaultCyberpunkSheet();
    sheet.identity.appearance = 'Cabelo raspado dos lados.';
    sheet.lifepath = [{ title: 'Roupas e Estilo Pessoal: Penteado', text: 'Moicano' }];
    sheet.cyberware = [
      piece('cyberbraco', 'Cyberbraço'),
      piece('cyberbraco', 'Cyberbraço'),
      piece('link-neural', 'Link Neural', 'neuralware'),
    ];
    const prompt = cyberpunkImagePrompt(sheet, 'Vex');
    expect(prompt).toContain('Vex');
    expect(prompt).toContain('Penteado: Moicano');
    expect(prompt.match(/braço cibernético/g)).toHaveLength(1);
    expect(prompt).not.toMatch(/humanidade|link neural/i);
    for (const text of [prompt, ...Object.values(CP_CHROME_LOOKS)])
      expect(text).not.toMatch(/humanidade|\b\d+\s*(pontos|PH)\b/i);
  });
});
