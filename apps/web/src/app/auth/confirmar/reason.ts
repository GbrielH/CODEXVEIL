export type AuthFailure =
  | 'cancelado'
  | 'link-senha'
  | 'link-conta'
  | 'link-invalido'
  | 'link-incompleto'
  | 'outro-navegador'
  | 'provedor'
  | 'configuracao';

/** Motivo quando o próprio serviço de login já devolve um erro no endereço (`?error=`). */
export function providerFailure(params: URLSearchParams): AuthFailure | null {
  const error = params.get('error');
  const code = params.get('error_code');
  if (!error && !code) return null;
  if (code === 'otp_expired') return 'link-invalido';
  return error === 'access_denied' ? 'cancelado' : 'provedor';
}

/** Motivo quando o link do e-mail não vale mais: o próximo passo depende do que a pessoa pediu. */
export function expiredLink(type: string): AuthFailure {
  if (type === 'recovery') return 'link-senha';
  return type === 'signup' || type === 'email' ? 'link-conta' : 'link-invalido';
}
