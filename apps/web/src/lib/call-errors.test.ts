import { describe, expect, it } from 'vitest';
import { callErrorMessage, mediaErrorMessage } from './call-errors';

const domError = (name: string, message: string) => Object.assign(new Error(message), { name });

describe('erros da call em português', () => {
  it('permissão negada explica como liberar, sem o texto cru do navegador', () => {
    const message = mediaErrorMessage(domError('NotAllowedError', 'Permission denied'), 'microfone');
    expect(message).toMatch(/bloqueou o microfone/);
    expect(message).toMatch(/cadeado/);
    expect(message).not.toMatch(/permission|denied/i);
  });

  it('compartilhar a tela fala da tela, nunca do microfone', () => {
    const message = mediaErrorMessage(domError('NotAllowedError', 'Permission denied'), 'tela');
    expect(message).toMatch(/Compartilhar tela/);
    expect(message).not.toMatch(/microfone|câmera/);
  });

  it('sem dispositivo, ocupado e rede têm a própria mensagem; erro estranho não vaza inglês', () => {
    expect(mediaErrorMessage(domError('NotFoundError', 'x'), 'camera')).toMatch(
      /Nenhuma câmera encontrada/,
    );
    expect(mediaErrorMessage(domError('NotFoundError', 'x'), 'microfone')).toMatch(
      /Nenhum microfone encontrado/,
    );
    expect(mediaErrorMessage(domError('NotReadableError', 'x'), 'microfone')).toMatch(/em uso/);
    expect(callErrorMessage(new Error('signal connection timed out'))).toMatch(/conexão/);
    expect(callErrorMessage(new Error('Something weird happened'))).not.toMatch(/weird/);
  });
});
