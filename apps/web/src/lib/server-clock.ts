/**
 * Hora do servidor, para comparar com `created_at` do banco. Relógio de aparelho erra por minutos, e
 * aí rolagem antiga passava por nova (ou nova por antiga). Mede a diferença uma vez por página.
 */
let offset = 0;
let measuring: Promise<void> | null = null;

export function syncServerClock(): Promise<void> {
  measuring ??= (async () => {
    try {
      const before = Date.now();
      const response = await fetch('/icons/icon-192.png', { method: 'HEAD', cache: 'no-store' });
      const server = Date.parse(response.headers.get('date') ?? '');
      // O cabeçalho só tem segundos inteiros: diferença menor que isso é arredondamento.
      const drift = server + 500 - (before + Date.now()) / 2;
      if (Number.isFinite(drift) && Math.abs(drift) > 1_500) offset = drift;
    } catch {
      // Sem rede: fica o relógio do aparelho; a próxima página mede de novo.
      measuring = null;
    }
  })();
  return measuring;
}

/** Um instante do servidor (como `created_at`) no relógio deste aparelho. */
export const toLocalTime = (serverTime: string): number => new Date(serverTime).getTime() - offset;
