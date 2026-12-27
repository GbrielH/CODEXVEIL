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

  it('no formato do pacote (perda e dado lado a lado), o dado também fica de fora', () => {
    const piece = { text: 'Reflexos acelerados.', humanity: 7, dice: '2d6', cost: 500 };
    expect(passageText(piece, false)).toBe('Reflexos acelerados.\ncost: 500');
    expect(passageText(piece, true)).toContain('dice: 2d6');
    expect(passageText({ text: 'Arma.', dice: '1d8' }, false)).toContain('dice: 1d8');
  });

  it('corta em volta da parte que fala da pergunta, sem ligar para acento', () => {
    const text = `${'Nada a ver. '.repeat(300)}Lesão crítica no braço quebrado.${' Outra coisa.'.repeat(300)}`;
    const cut = bestWindow(text, 'o que é lesao critica?', 600);
    expect(cut.length).toBeLessThan(610);
    expect(cut).toContain('Lesão crítica');
  });
});
