import { findSystem, SYSTEM_IDS } from '@codexveil/rpg-systems';
import { tomoActionsPrompt } from '@codexveil/validation';
import { describe, expect, it } from 'vitest';
import { tomoKnowledge } from './tomo-knowledge';

describe('base do Tomo', () => {
  it('conhece todos os sistemas da plataforma', () => {
    const base = tomoKnowledge({});
    for (const id of SYSTEM_IDS) expect(base).toContain(findSystem(id)!.name);
  });

  it('fala das telas de hoje (abas fundidas, Muse, Taverna, vínculo)', () => {
    const base = tomoKnowledge({});
    expect(base).toContain('Não existe mais uma aba "Revelações"');
    expect(base).toContain('Conectar o Muse');
    expect(base).toContain('Vincular');
    expect(base).toContain('Chamar o Tomo');
  });

  it('só traz as regras do sistema em jogo', () => {
    const cyberpunk = tomoKnowledge({ systemId: 'cyberpunk-red' });
    expect(cyberpunk).toContain('não tem nível de personagem');
    expect(cyberpunk).not.toContain('Juíza');
    const sds = tomoKnowledge({ systemId: 'som-das-seis' });
    expect(sds).toContain('Antecedente');
    expect(sds).toContain('CC BY-SA 4.0');
    expect(sds).not.toContain('eurodólares');
  });

  it('leva o guia rápido e as tabelas dos dois sistemas da mesa', () => {
    const cyberpunk = tomoKnowledge({ systemId: 'cyberpunk-red' });
    expect(cyberpunk).toContain('Ações NET por turno');
    expect(cyberpunk).toContain('Trauma Team');
    const sds = tomoKnowledge({ systemId: 'som-das-seis' });
    expect(sds).toContain('Light My Fire');
    expect(sds).not.toContain('só a Juíza): [');
    expect(tomoKnowledge({ systemId: 'som-das-seis', isGm: true })).toContain('Reações de NPC');
  });

  it('manda guardar o segredo da Humanidade quando quem pergunta é jogador', () => {
    expect(tomoKnowledge({ systemId: 'cyberpunk-red', isGm: false })).toContain(
      'segredo do mestre',
    );
    expect(tomoKnowledge({ systemId: 'cyberpunk-red', isGm: true })).toContain(
      'Painel de Humanidade',
    );
  });
});

describe('ficha de criatura que o Tomo preenche', () => {
  it.each(SYSTEM_IDS)('o exemplo de %s passa no esquema do sistema', (id) => {
    const prompt = tomoActionsPrompt({
      campaignRole: 'gm',
      characterEditable: false,
      systemId: id,
    });
    const line = prompt.split('\n').find((entry) => /^ {2}.*\("estatisticas"/.test(entry))!;
    const json = line.slice(line.indexOf('{'), line.lastIndexOf('}') + 1);
    const parsed = findSystem(id)!.statBlockSchema.safeParse({
      name: 'Teste',
      size: 'medium',
      ...(JSON.parse(json) as object),
    });
    expect(parsed.success).toBe(true);
  });
});
