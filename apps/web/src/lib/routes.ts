/**
 * Rotas da aplicação e regras de acesso usadas pelo proxy.
 * A proteção real dos dados é o RLS; o proxy apenas evita renderizar áreas privadas
 * para visitantes e mantém a sessão renovada.
 */

export const routes = {
  home: '/',
  signIn: '/entrar',
  signUp: '/cadastro',
  forgotPassword: '/recuperar-senha',
  resetPassword: '/redefinir-senha',
  authConfirm: '/auth/confirmar',
  authError: '/auth/erro',
  dashboard: '/painel',
  profile: '/perfil',
  muse: '/perfil/muse',
  community: '/comunidade',
  campaigns: '/campanhas',
  newCampaign: '/campanhas/nova',
  characters: '/personagens',
  friends: '/amigos',
  guides: '/guia',
  newCharacter: '/personagens/novo',
  books: '/livros',
  myDice: '/meus-dados',
  call: '/call',
  party: '/festa',
  licenses: '/licencas',
  privacy: '/privacidade',
  terms: '/termos',
} as const;

export function campaignPath(campaignId: string, section = ''): string {
  return `/campanhas/${campaignId}${section}`;
}

export function characterPath(characterId: string): string {
  return `/personagens/${characterId}`;
}

/** Para onde ir depois de excluir uma ficha: NPC e inimigo voltam à Biblioteca da campanha deles. */
export function afterCharacterDelete(npcCampaignId: string | null): string {
  return npcCampaignId
    ? `${campaignPath(npcCampaignId, '/biblioteca')}?aviso=registro-excluido`
    : `${routes.characters}?aviso=personagem-excluido`;
}

/** Ficha completa de NPC/Inimigo aberta dentro da Biblioteca: a campanha e a aba continuam no lugar. */
export function librarySheetPath(campaignId: string, characterId: string): string {
  return campaignPath(campaignId, `/biblioteca/ficha/${characterId}`);
}

/** Leitor de um livro importado: em "Meus livros" (do dono) ou na campanha que o liberou. */
export function bookPath(packId: string, section = '', campaignId?: string): string {
  return campaignId
    ? `/campanhas/${campaignId}/livros/${packId}${section}`
    : `/livros/${packId}${section}`;
}

export function sessionPath(campaignId: string, sessionId: string, section = ''): string {
  return `/campanhas/${campaignId}/sessoes/${sessionId}${section}`;
}

/** Quadro de narração do mestre: `s` = sessão, `quadro` = quadro, `cartao` = bloco a centralizar. */
export function boardPath(
  campaignId: string,
  query: { s?: string; quadro?: string; cartao?: string; painel?: string } = {},
): string {
  const search = new URLSearchParams(
    Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1])),
  ).toString();
  return campaignPath(campaignId, `/quadro${search ? `?${search}` : ''}`);
}

/** Áreas que exigem sessão. */
const privatePrefixes = [
  '/painel',
  '/perfil',
  '/comunidade',
  '/campanhas',
  '/personagens',
  '/convite',
  '/livros',
  '/call',
  '/festa',
  '/meus-dados',
  '/amigos',
  '/guia',
];

/** Páginas que não fazem sentido para quem já está autenticado. */
const guestOnlyPaths = [routes.signIn, routes.signUp, routes.forgotPassword];

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isPrivatePath(pathname: string): boolean {
  return privatePrefixes.some((prefix) => matchesPrefix(pathname, prefix));
}

export function isGuestOnlyPath(pathname: string): boolean {
  return guestOnlyPaths.some((path) => matchesPrefix(pathname, path));
}

/** Caminho de login preservando o destino original. */
export function signInPath(next?: string, reason?: 'sessao-expirada'): string {
  const params = new URLSearchParams();
  if (next && next !== routes.dashboard) params.set('next', next);
  if (reason) params.set('motivo', reason);
  const query = params.toString();
  return query ? `${routes.signIn}?${query}` : routes.signIn;
}

/** Sala do Modo Festa. */
export function partyPath(roomId: string): string {
  return `/festa/${roomId}`;
}

/** Sala de call pelo link curto. */
export function callPath(slug: string): string {
  return `/call/${slug}`;
}
