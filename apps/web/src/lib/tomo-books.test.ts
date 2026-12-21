import { describe, expect, it } from 'vitest';
import { bestWindow, passageText } from './tomo-books';

describe('trechos de livro para o Tomo', () => {
  const chrome = {
    key: 'sandevistan',
    text: 'Bônus de Iniciativa por um minuto.',
    humanity: { loss: 7, dice: '2d6' },
    cost: 500,
  };

  it('jogador não recebe o número de Humanidade; o mestre recebe', () => {
    expect(passageText(chrome, false)).toBe('Bônus de Iniciativa por um minuto.\ncost: 500');
    expect(passageText(chrome, true)).toContain('loss: 7');
  });

  it('corta em volta da parte que fala da pergunta, sem ligar para acento', () => {
    const text = `${'Nada a ver. '.repeat(300)}Lesão crítica no braço quebrado.${' Outra coisa.'.repeat(300)}`;
    const cut = bestWindow(text, 'o que é lesao critica?', 600);
    expect(cut.length).toBeLessThan(610);
    expect(cut).toContain('Lesão crítica');
  });
});
