import { describe, expect, it } from 'vitest';
import {
  ASSIMILACAO_STARTING_PACKAGES,
  assimilacaoPackageItems,
  assimilacaoStartingEquipmentIssues,
} from './equipment';
import { createDefaultAssimilacaoSheet } from './sheet';

const item = (name: string, scarcity: number, artifact = false) => ({
  name,
  scarcity,
  artifact,
  origin: 'inicial' as const,
  notes: '',
});

describe('equipamento inicial e Escassez (p. 90 e 94)', () => {
  it('nove pacotes de cinco itens', () => {
    expect(ASSIMILACAO_STARTING_PACKAGES).toHaveLength(9);
    for (const entry of ASSIMILACAO_STARTING_PACKAGES) expect(entry.items).toHaveLength(5);
    expect(assimilacaoPackageItems('curandeiro').map((entry) => entry.name)).toContain('Serrote');
  });

  it('até três comuns OU um Artefato, dentro do teto da campanha', () => {
    const sheet = createDefaultAssimilacaoSheet();
    const withItems = (items: ReturnType<typeof item>[]) => ({
      equipment: { ...sheet.equipment, items },
    });
    expect(
      assimilacaoStartingEquipmentIssues(withItems([item('Faca', 1), item('Machado', 2)]), 2),
    ).toEqual([]);
    expect(assimilacaoStartingEquipmentIssues(withItems([item('Revólver', 5, true)]), 2)).toContain(
      'Revólver: Escassez 5 passa do teto da campanha (2).',
    );
    expect(
      assimilacaoStartingEquipmentIssues(
        withItems([item('Faca', 1), item('Lanterna', 1, true)]),
        2,
      ),
    ).toContain('Na criação: até três equipamentos comuns OU um Artefato, não os dois.');
    expect(
      assimilacaoStartingEquipmentIssues(
        withItems([item('A', 1), item('B', 1), item('C', 1), item('D', 1)]),
        2,
      ),
    ).toContain('Na criação entram no máximo três equipamentos comuns extras.');
  });
});
