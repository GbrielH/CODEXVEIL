/**
 * Diz se o app está sem conexão, sem biblioteca nativa: quando um pedido falha por rede, confere o
 * servidor; se ele também não responde, avisa e tenta de novo sozinho, com espera crescente.
 */
const FIRST_RETRY_MS = 3_000;
const MAX_RETRY_MS = 30_000;

/** Espera antes da próxima tentativa: 3 s, 6 s, 12 s, 24 s e depois 30 s. */
export const retryDelay = (attempt: number) =>
  Math.min(MAX_RETRY_MS, FIRST_RETRY_MS * 2 ** Math.min(attempt, 5));

/** Pedido cancelado pelo próprio app não é falta de internet. */
export const isNetworkFailure = (error: unknown) =>
  !(error instanceof Error && error.name === 'AbortError');

export class ConnectionMonitor {
  private down = false;
  private probing = false;
  private attempt = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly watchers = new Set<() => void>();
  private readonly returns = new Set<() => void>();
  private readonly probe: () => Promise<unknown>;

  /** `probe`: qualquer resposta do servidor serve; só a falha de rede rejeita. */
  constructor(probe: () => Promise<unknown>) {
    this.probe = probe;
  }

  readonly isOffline = () => this.down;

  readonly watch = (listener: () => void) => {
    this.watchers.add(listener);
    return () => {
      this.watchers.delete(listener);
    };
  };

  /** Chamado quando a conexão volta, para refazer o que falhou. */
  readonly onReturn = (listener: () => void) => {
    this.returns.add(listener);
    return () => {
      this.returns.delete(listener);
    };
  };

  /** Confere agora (falha de um pedido, botão "Tentar agora" ou volta ao app). */
  readonly check = async (): Promise<void> => {
    if (this.probing) return;
    this.probing = true;
    clearTimeout(this.timer);
    try {
      await this.probe();
      this.succeeded();
    } catch {
      this.set(true);
      this.timer = setTimeout(() => void this.check(), retryDelay(this.attempt++));
    } finally {
      this.probing = false;
    }
  };

  /** Um pedido qualquer teve resposta: a rede está de pé. */
  readonly succeeded = () => {
    clearTimeout(this.timer);
    this.attempt = 0;
    if (!this.down) return;
    this.set(false);
    for (const listener of [...this.returns]) listener();
  };

  private set(down: boolean) {
    if (this.down === down) return;
    this.down = down;
    for (const listener of [...this.watchers]) listener();
  }
}
