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
  /** Dinheiro do sistema no campo Valor: exemplo e o que a sigla quer dizer. */
  value: { example: string; hint: string };
  /** Raridade no sistema: exemplo e explicação para quem nunca viu o termo. */
  rarity: { example: string; hint: string };
  /** Geradores rápidos de NPC e monstro (de fantasia) fazem sentido nesta mesa? */
  quickGenerators: boolean;
}

const FANTASY: Omit<LibraryTerms, 'value' | 'rarity'> = {
  monster: 'Monstro',
  monsters: 'Monstros',
  monstersLower: 'monstros',
  itemHint: 'Um item só da sua mesa: arma, relíquia, chave, poção da casa…',
  itemsIntro: 'Itens criados por você para esta mesa.',
  quickGenerators: true,
};

const CYBERPUNK: Omit<LibraryTerms, 'value' | 'rarity'> = {
  monster: 'Inimigo',
  monsters: 'Inimigos',
  monstersLower: 'inimigos',
  itemHint: 'Um item só da sua mesa: arma, implante, chip, droga de rua, credencial…',
  itemsIntro: 'Equipamento criado por você para esta mesa.',
  quickGenerators: false,
};

const FREE_VALUE = {
  example: 'Ex.: 50 moedas',
  hint: 'Quanto custa, na moeda do seu mundo. Opcional.',
};
const FREE_RARITY = {
  example: 'Ex.: Raro',
  hint: 'O quanto é difícil de achar, com as suas palavras. Só informa: não muda nenhuma conta.',
};

const VALUES: Record<string, LibraryTerms['value']> = {
  dnd5e: { example: 'Ex.: 50 PO', hint: 'PO = peças de ouro, a moeda mais comum. Opcional.' },
  tormenta20: { example: 'Ex.: T$ 50', hint: 'T$ = Tibares, a moeda de Arton. Opcional.' },
  'cyberpunk-red': {
    example: 'Ex.: 500eb',
    hint: 'eb = eurodólares, o dinheiro da rua. Opcional.',
  },
};

const RARITIES: Record<string, LibraryTerms['rarity']> = {
  dnd5e: {
    example: 'Ex.: Raro',
    hint: 'O quanto é difícil de achar: comum, incomum, raro, muito raro, lendário ou artefato. Quanto mais raro, mais forte costuma ser. Só informa: não muda nenhuma conta.',
  },
  'cyberpunk-red': {
    example: 'Ex.: Difícil de achar',
    hint: 'O quanto é difícil de achar na rua, com as suas palavras. Só informa: não muda o preço nem as contas.',
  },
};

export function libraryTerms(systemId: string): LibraryTerms {
  return {
    ...(systemId === 'cyberpunk-red' ? CYBERPUNK : FANTASY),
    value: VALUES[systemId] ?? FREE_VALUE,
    rarity: RARITIES[systemId] ?? FREE_RARITY,
  };
}
