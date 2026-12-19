/**
 * Palavras da biblioteca de cada sistema. No Cyberpunk RED não há "monstros" nem "itens
 * mágicos": a ficha de ameaça é de inimigo (gangue, segurança corporativa, ciberpsicopata).
 */
export interface LibraryTerms {
  monster: string;
  monsters: string;
  /** Em minúsculas, no meio de frases. */
  monstersLower: string;
  itemHint: string;
  itemsIntro: string;
  /** Geradores rápidos de NPC e monstro (de fantasia) fazem sentido nesta mesa? */
  quickGenerators: boolean;
}

const FANTASY: LibraryTerms = {
  monster: 'Monstro',
  monsters: 'Monstros',
  monstersLower: 'monstros',
  itemHint: 'Um item que não está no livro: arma, relíquia, chave, poção da casa…',
  itemsIntro: 'Itens criados por você (fora do livro) e itens copiados dos livros.',
  quickGenerators: true,
};

const CYBERPUNK: LibraryTerms = {
  monster: 'Inimigo',
  monsters: 'Inimigos',
  monstersLower: 'inimigos',
  itemHint: 'Um item que não está no livro: arma, implante, chip, droga de rua, credencial…',
  itemsIntro: 'Equipamento criado por você (fora do livro) e itens copiados dos livros.',
  quickGenerators: false,
};

export function libraryTerms(systemId: string): LibraryTerms {
  return systemId === 'cyberpunk-red' ? CYBERPUNK : FANTASY;
}
