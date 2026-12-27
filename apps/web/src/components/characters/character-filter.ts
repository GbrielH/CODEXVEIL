export interface CharacterCard {
  id: string;
  name: string;
  subtitle: string;
  systemId: string;
  systemName: string;
  campaignName: string | null;
  portraitUrl: string | null;
  classId: string | null;
  updatedAt: string;
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Busca no nome, na classe, na campanha e no sistema (sem ligar para acento) e filtra pelo sistema. */
export function filterCharacters(
  cards: readonly CharacterCard[],
  { query, systemId }: { query: string; systemId: string },
): CharacterCard[] {
  const term = plain(query.trim());
  return cards.filter(
    (card) =>
      (!systemId || card.systemId === systemId) &&
      plain(`${card.name} ${card.subtitle} ${card.campaignName ?? ''} ${card.systemName}`).includes(
        term,
      ),
  );
}
