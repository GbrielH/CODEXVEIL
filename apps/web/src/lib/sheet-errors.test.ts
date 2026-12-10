import { parseTriangleAgencySheet } from '@codexveil/rpg-systems/triangle-agency';
import { describe, expect, it } from 'vitest';
import { dropBlankRelationships, sheetErrorMessage } from './sheet-errors';

const blank = { name: '', description: '', connection: 0, bonus: '' };

describe('relacionamentos do Triangle na criação', () => {
  it('três relacionamentos em branco não impedem criar o agente', () => {
    const sheet = parseTriangleAgencySheet(
      dropBlankRelationships({ relationships: [blank, blank, blank] }),
    );
    expect(sheet.relationships).toEqual([]);
  });

  it('mantém os relacionamentos preenchidos', () => {
    const sheet = parseTriangleAgencySheet(
      dropBlankRelationships({ relationships: [{ ...blank, name: 'Irmã' }, blank] }),
    );
    expect(sheet.relationships.map((entry) => entry.name)).toEqual(['Irmã']);
  });

  it('o erro diz qual campo falhou', () => {
    let message = '';
    try {
      parseTriangleAgencySheet({ relationships: [{ ...blank, name: 'Irmã' }, blank] });
    } catch (cause) {
      message = sheetErrorMessage(cause, 'A ficha do Agente tem dados inválidos.');
    }
    expect(message).toBe(
      'A ficha do Agente tem dados inválidos. Confira Relacionamento 2: nome está vazio ou abaixo do mínimo.',
    );
  });

  it('erro que não é de validação fica com a mensagem genérica', () => {
    expect(sheetErrorMessage(new Error('x'), 'Falhou.')).toBe('Falhou.');
  });
});

describe('pendências do assistente do Triangle', () => {
  it('linhas em branco contam como Relacionamentos faltando, antes do envio', async () => {
    const { creationIssues } = await import('@codexveil/rpg-systems/triangle-agency');
    const sheet = parseTriangleAgencySheet(
      dropBlankRelationships({ relationships: [blank, blank, blank] }),
    );
    expect(creationIssues(sheet)).toContain('Registre os 3 Relacionamentos.');
  });
});
