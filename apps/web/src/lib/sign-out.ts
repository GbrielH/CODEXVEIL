/**
 * Sair da conta só pelo navegador: derruba as assinaturas em tempo real, encerra a sessão (o
 * Supabase revoga o token e apaga os cookies) e recarrega a página inicial do zero.
 *
 * Não usa ação do servidor: depois de apagar os cookies, a ação seria enviada à página atual, e em
 * páginas privadas (aba Jogo, ficha, painel) o proxy a redirecionava para o login, o que quebrava a
 * ação e mostrava "Algo deu errado".
 */
export interface SignOutClient {
  removeAllChannels(): unknown;
  auth: { signOut(): Promise<unknown> };
}

export async function signOutEverywhere(
  client: SignOutClient,
  navigate: (path: string) => void,
  home = '/',
): Promise<void> {
  try {
    await client.removeAllChannels();
  } catch {
    // Canais já fechados não impedem a saída.
  }
  try {
    await client.auth.signOut();
  } catch {
    // Sem rede: a sessão local some mesmo assim na recarga; o token expira sozinho.
  }
  navigate(home);
}
