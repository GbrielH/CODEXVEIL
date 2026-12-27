import { describe, expect, it } from 'vitest';
import { expiredLink, providerFailure } from './reason';

const reason = (query: string) => providerFailure(new URLSearchParams(query));

describe('motivo da falha no login', () => {
  it('quem desiste no Google não recebe a mensagem de link de e-mail incompleto', () => {
    expect(reason('error=access_denied&error_description=x')).toBe('cancelado');
    expect(reason('error=server_error&error_code=unexpected_failure')).toBe('provedor');
  });

  it('link vencido devolvido como erro continua sendo link vencido', () => {
    expect(reason('error=access_denied&error_code=otp_expired')).toBe('link-invalido');
  });

  it('sem erro no endereço, segue o fluxo normal', () => {
    expect(reason('code=abc&next=/painel')).toBeNull();
  });

  it('o próximo passo muda com o tipo do link', () => {
    expect(expiredLink('recovery')).toBe('link-senha');
    expect(expiredLink('signup')).toBe('link-conta');
    expect(expiredLink('email_change')).toBe('link-invalido');
  });
});
