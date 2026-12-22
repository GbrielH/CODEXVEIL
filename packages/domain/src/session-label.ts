/** "Sessão 4" ou, para as que ficam fora da numeração da campanha, "Sessão extra". */
export const sessionLabel = (session: { number: number | null }): string =>
  session.number === null ? 'Sessão extra' : `Sessão ${session.number}`;
