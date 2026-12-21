/**
 * Erros da call em português claro, com o caminho para resolver. O LiveKit e o navegador mandam
 * mensagens em inglês ("Permission denied", "Requested device not found"…); nenhuma delas chega
 * crua à tela.
 */

export type CallMediaKind = 'microfone' | 'camera' | 'tela';

const DEVICE_NAME: Record<CallMediaKind, string> = {
  microfone: 'o microfone',
  camera: 'a câmera',
  tela: 'o compartilhamento de tela',
};

/** Nome do erro do navegador (DOMException) ou do LiveKit, sem depender da mensagem em inglês. */
function errorName(error: unknown): string {
  if (error && typeof error === 'object') {
    const name = (error as { name?: unknown }).name;
    if (typeof name === 'string') return name;
  }
  return '';
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === 'string' ? error : '';
}

/** Mensagem para falha ao ligar microfone, câmera ou compartilhar a tela. */
export function mediaErrorMessage(error: unknown, kind: CallMediaKind): string {
  const name = errorName(error);
  const text = errorText(error).toLowerCase();
  const device = DEVICE_NAME[kind];
  if (kind === 'tela') {
    if (name === 'NotAllowedError' || /denied|permission|cancel/.test(text))
      return 'O compartilhamento foi cancelado ou bloqueado. Clique em “Compartilhar tela” de novo e escolha a janela, aba ou tela inteira.';
    if (name === 'NotSupportedError' || /not supported/.test(text))
      return 'Este navegador não compartilha a tela. Use o Chrome, o Edge ou o Firefox no computador.';
    return 'Não foi possível compartilhar a tela. Tente de novo.';
  }
  if (name === 'NotAllowedError' || name === 'SecurityError' || /permission|denied/.test(text))
    return `O navegador bloqueou ${device}. Libere nas permissões do site: clique no cadeado ao lado do endereço, permita ${kind === 'camera' ? 'a câmera' : 'o microfone'} e tente de novo.`;
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || /not found|requested device/.test(text))
    return `Nenhum${kind === 'camera' ? 'a câmera encontrada' : ' microfone encontrado'}. Confira se está conectado e escolha outro no menu ao lado.`;
  if (name === 'NotReadableError' || /in use|could not start|busy/.test(text))
    return `${kind === 'camera' ? 'A câmera' : 'O microfone'} está em uso por outro programa. Feche o outro programa (outra call, gravador) e tente de novo.`;
  return `Não foi possível ligar ${device}. Tente de novo.`;
}

/** Erro geral da conexão da call. */
export function callErrorMessage(error: unknown): string {
  const text = errorText(error).toLowerCase();
  if (/permission|denied|notallowed/.test(text) || errorName(error) === 'NotAllowedError')
    return mediaErrorMessage(error, 'microfone');
  if (/network|connection|websocket|signal|timeout|timed out/.test(text))
    return 'A conexão com a call falhou. Confira a internet; o Codexveil tenta reconectar sozinho.';
  if (/token|unauthorized|401|403/.test(text))
    return 'A entrada na call expirou. Recarregue a página para entrar de novo.';
  return 'Algo deu errado na call. Se o áudio parar, saia e entre de novo.';
}
