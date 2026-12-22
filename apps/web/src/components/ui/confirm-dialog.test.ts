import { describe, expect, it } from 'vitest';
import { isRedirect } from './confirm-dialog';

describe('confirmação com redirecionamento', () => {
  it('o aviso interno do Next não é uma falha; erros de verdade continuam sendo', () => {
    const redirect = Object.assign(new Error('NEXT_REDIRECT'), {
      digest: 'NEXT_REDIRECT;push;/campanhas/1/biblioteca?aviso=registro-excluido;303;',
    });
    expect(isRedirect(redirect)).toBe(true);
    for (const cause of [new Error('Sem permissão.'), null, 'x', { digest: '123' }])
      expect(isRedirect(cause)).toBe(false);
  });
});
