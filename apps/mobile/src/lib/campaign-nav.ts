import { createContext, useContext, useLayoutEffect, useState, useSyncExternalStore } from 'react';

/** O que a navegação da campanha precisa saber para montar os destinos de cada pessoa. */
export interface CampaignNavInfo {
  name: string;
  systemId: string;
  isGm: boolean;
  /** Personagem da própria pessoa nesta campanha. */
  characterId: string | null;
  /** Sessão em andamento, ou a próxima, ou a última. */
  sessionId: string | null;
}

export type DestinationKey =
  | 'inicio'
  | 'ficha'
  | 'jogo'
  | 'mapa'
  | 'quadro'
  | 'sessao'
  | 'revelacoes'
  | 'dados'
  | 'biblioteca'
  | 'guia'
  | 'acampamento'
  | 'anotacoes'
  | 'momentos'
  | 'convites'
  | 'configuracoes';

export interface Destination {
  key: DestinationKey;
  label: string;
  /** O que a pessoa encontra lá, em uma linha. */
  hint: string;
}

export interface DestinationGroup {
  title: string;
  items: Destination[];
}

/** Os destinos do dia a dia, na barra do pé da tela: Início, três do papel e "Mais". */
export function mainDestinations(info: CampaignNavInfo): Destination[] {
  const start: Destination = { key: 'inicio', label: 'Início', hint: 'Resumo da campanha' };
  const game: Destination = {
    key: 'jogo',
    label: 'Jogo',
    hint: info.isGm
      ? 'Combate, grupo, cena e dados da mesa'
      : 'De quem é a vez, a sua vida e os seus dados',
  };
  const map: Destination = {
    key: 'mapa',
    label: 'Mapa',
    hint: info.isGm ? 'Mostrar mapas e mover as peças' : 'Onde todos estão. Mova a sua peça',
  };
  if (info.isGm)
    return [
      start,
      game,
      map,
      { key: 'quadro', label: 'Quadro', hint: 'O seu planejamento. Só você vê' },
    ];
  return [
    start,
    ...(info.characterId
      ? [{ key: 'ficha' as const, label: 'Ficha', hint: 'O seu personagem' }]
      : []),
    game,
    map,
  ];
}

/** O resto, em poucos grupos com nome de tarefa. Vale para o Início, para o "Mais" e a lateral. */
export function groupedDestinations(info: CampaignNavInfo): DestinationGroup[] {
  const { isGm } = info;
  return [
    {
      title: 'Na sessão',
      items: [
        ...(info.sessionId
          ? [
              {
                key: 'sessao' as const,
                label: isGm ? 'Roteiro da sessão' : 'Sessão',
                hint: isGm ? 'Ler e liberar cada trecho' : 'O que o mestre já contou',
              },
            ]
          : []),
        {
          key: 'revelacoes',
          label: 'Revelações e anexos',
          hint: isGm ? 'Entregar cartas, pistas e imagens' : 'Cartas, pistas e imagens do mestre',
        },
        { key: 'dados', label: 'Dados', hint: 'Rolar e ver o que a mesa rolou' },
      ],
    },
    {
      title: 'Consultar',
      items: [
        {
          key: 'biblioteca',
          label: 'Biblioteca',
          hint: isGm ? 'Personagens, inimigos e itens' : 'Quem e o que vocês já conhecem',
        },
        { key: 'guia', label: 'Guia rápido', hint: 'As regras explicadas, com busca' },
        ...(info.systemId === 'som-das-seis'
          ? [
              {
                key: 'acampamento' as const,
                label: 'Acampamento',
                hint: 'Materiais e reformas do bando',
              },
            ]
          : []),
      ],
    },
    {
      title: 'Guardar',
      items: [
        {
          key: 'anotacoes',
          label: 'Anotações',
          hint: isGm ? 'Segredos da história e notas suas' : 'Pistas e nomes. Só você lê',
        },
        { key: 'momentos', label: 'Momentos', hint: 'As melhores falas e cenas' },
      ],
    },
    ...(isGm
      ? [
          {
            title: 'Organizar a mesa',
            items: [
              { key: 'convites' as const, label: 'Convites', hint: 'Chamar jogadores' },
              {
                key: 'configuracoes' as const,
                label: 'Configurações',
                hint: 'Nome, capa, turnos e permissões',
              },
            ],
          },
        ]
      : []),
  ];
}

export interface CampaignPlace {
  campaignId: string;
  /** Destino aberto agora; `null` numa tela da campanha sem destino próprio (ficha de outra pessoa). */
  current: DestinationKey | null;
  /** Tela de um registro da Biblioteca (criatura ou item), onde o mestre edita. */
  detail: boolean;
}

const SCREENS: ReadonlySet<string> = new Set([
  'jogo',
  'mapa',
  'quadro',
  'revelacoes',
  'dados',
  'biblioteca',
  'guia',
  'acampamento',
  'anotacoes',
  'momentos',
  'convites',
  'configuracoes',
]);

/**
 * Em que campanha e em que destino a pessoa está, pela rota. A ficha e a sessão moram fora de
 * `/campanha/[id]`; quando abertas de dentro da campanha, levam `campanha` no endereço.
 */
export function campaignPlace(
  segments: readonly string[],
  params: { id?: string | string[]; campanha?: string | string[] },
): CampaignPlace | null {
  const one = (value: string | string[] | undefined) =>
    typeof value === 'string' && value ? value : null;
  const [root, area, slot, screen] = segments;
  if (root !== '(app)' || slot !== '[id]') return null;
  if (area === 'campanha') {
    const campaignId = one(params.id);
    if (!campaignId) return null;
    if (!screen) return { campaignId, current: 'inicio', detail: false };
    if (screen === 'criatura' || screen === 'item')
      return { campaignId, current: 'biblioteca', detail: true };
    return {
      campaignId,
      current: SCREENS.has(screen) ? (screen as DestinationKey) : null,
      detail: false,
    };
  }
  const campaignId = one(params.campanha);
  if (!campaignId) return null;
  if (area === 'sessao') return { campaignId, current: 'sessao', detail: false };
  if (area === 'personagem') return { campaignId, current: 'ficha', detail: false };
  return null;
}

/** Endereço de cada destino. */
export function destinationHref(
  key: DestinationKey,
  campaignId: string,
  info: Pick<CampaignNavInfo, 'characterId' | 'sessionId'>,
): string {
  if (key === 'inicio') return `/campanha/${campaignId}`;
  if (key === 'ficha' && info.characterId)
    return `/personagem/${info.characterId}?campanha=${campaignId}`;
  if (key === 'sessao' && info.sessionId) return `/sessao/${info.sessionId}?campanha=${campaignId}`;
  return `/campanha/${campaignId}/${key}`;
}

// O que já se sabe de cada campanha: o Início grava ao carregar, e a barra aparece sem esperar.
const known = new Map<string, CampaignNavInfo>();
const listeners = new Set<() => void>();
const keyOf = (userId: string, campaignId: string) => `${userId}:${campaignId}`;

export function rememberCampaignNav(userId: string, campaignId: string, info: CampaignNavInfo) {
  const key = keyOf(userId, campaignId);
  if (JSON.stringify(known.get(key)) === JSON.stringify(info)) return;
  known.set(key, info);
  for (const listener of listeners) listener();
}

export function knownCampaignNav(userId: string, campaignId: string): CampaignNavInfo | null {
  return known.get(keyOf(userId, campaignId)) ?? null;
}

export function useKnownCampaignNav(
  userId: string,
  campaignId: string | null,
): CampaignNavInfo | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => (campaignId ? knownCampaignNav(userId, campaignId) : null),
    () => null,
  );
}

const unsavedWarning = {
  title: 'Sair sem salvar?',
  message: 'Há alterações que ainda não foram salvas. Se sair, você pode perdê-las.',
  confirmLabel: 'Sair sem salvar',
  cancelLabel: 'Continuar aqui',
  tone: 'danger',
} as const;

/** Cada tela mantém seus registros enquanto continua na pilha. */
export function createUnsavedWork() {
  const pending = new Map<symbol, string | undefined>();
  const subscribers = new Set<() => void>();
  let asking = false;

  const notify = () => {
    for (const listener of subscribers) listener();
  };
  const hasUnsavedWork = (tab?: string) => {
    if (tab === undefined) return pending.size > 0;
    for (const owner of pending.values()) {
      if (owner === tab) return true;
    }
    return false;
  };

  return {
    register(tab?: string) {
      const token = Symbol();
      pending.set(token, tab);
      notify();
      return () => {
        if (pending.delete(token)) notify();
      };
    },
    subscribe(listener: () => void) {
      subscribers.add(listener);
      return () => {
        subscribers.delete(listener);
      };
    },
    hasUnsavedWork,
    async canLeave(confirm: (options: typeof unsavedWarning) => Promise<boolean>, tab?: string) {
      if (asking) return false;
      if (!hasUnsavedWork(tab)) return true;
      asking = true;
      try {
        return await confirm(unsavedWarning);
      } finally {
        asking = false;
      }
    },
  };
}

export type UnsavedWork = ReturnType<typeof createUnsavedWork>;
export const UnsavedWorkContext = createContext<UnsavedWork | null>(null);
export const UnsavedTabContext = createContext<string | undefined>(undefined);

/** A própria tela ou aba retira o registro ao salvar ou desmontar. */
export function useUnsavedWork(active: boolean) {
  const work = useContext(UnsavedWorkContext);
  const tab = useContext(UnsavedTabContext);
  useLayoutEffect(() => {
    if (active && work) return work.register(tab);
  }, [active, tab, work]);
  return work;
}

/** Para campos serializáveis que começam preenchidos e só gravam por botão. */
export function useUnsavedDraft(value: unknown) {
  const snapshot = JSON.stringify(value);
  const [saved, setSaved] = useState(snapshot);
  useUnsavedWork(snapshot !== saved);
  // Guarda a versão enviada, mesmo se a pessoa continuar digitando durante a gravação.
  return () => setSaved(snapshot);
}
