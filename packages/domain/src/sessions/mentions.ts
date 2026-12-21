/** Quem o mestre citou no roteiro ou no quadro: vira elenco da sessão sem ele marcar um a um. */

const plain = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const contains = (text: string, words: string) => ` ${text} `.includes(` ${words} `);

/**
 * Ids dos nomes citados no texto. Vale o nome inteiro (sem ligar para acento ou maiúscula) ou uma
 * palavra dele com inicial maiúscula e 4 letras ou mais ("Smasher", "Kuroda"), desde que nenhum
 * outro nome da lista tenha a mesma palavra.
 */
export function mentionedIds(
  texts: readonly string[],
  names: readonly { id: string; name: string }[],
): string[] {
  const text = plain(texts.join('\n'));
  if (!text) return [];
  const lower = text.toLowerCase();
  const wordsOf = (name: string) => [
    ...new Set(
      plain(name)
        .split(' ')
        .filter((word) => /^\p{Lu}\p{L}{3,}$/u.test(word)),
    ),
  ];
  const owners = new Map<string, number>();
  for (const { name } of names)
    for (const word of wordsOf(name)) owners.set(word, (owners.get(word) ?? 0) + 1);
  return names
    .filter(({ name }) => {
      const full = plain(name).toLowerCase();
      if (!full) return false;
      return (
        contains(lower, full) ||
        wordsOf(name).some((word) => owners.get(word) === 1 && contains(text, word))
      );
    })
    .map(({ id }) => id);
}
