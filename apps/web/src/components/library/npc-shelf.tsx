'use client';

import {
  addLibraryEntry,
  createLibraryFolder,
  deleteLibraryFolder,
  removeLibraryEntry,
  setCharacterNpcState,
  setCreatureArchived,
  setCreatureKind,
  updateLibraryFolder,
  type LibraryEntry,
  type LibraryFolder,
} from '@codexveil/database';
import type { SharedVisibility } from '@codexveil/domain';
import {
  ChevronDown,
  EyeOff,
  FolderPlus,
  Package,
  Pencil,
  Skull,
  Trash2,
  UserRound,
} from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore, type DragEvent, type ReactNode } from 'react';
import { ItemVisibilityToggle } from '@/components/library/item-editor';
import { NpcSheetRelease } from '@/components/library/npc-sheet-release';
import { VisibilityToggle } from '@/components/library/visibility-toggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MenuButton, type MenuItem } from '@/components/ui/menu';
import { useConfirm } from '@/components/ui/use-confirm';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { cx } from '@/lib/cx';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

export interface ShelfCard {
  id: string;
  /** Ficha completa (personagem guardado como NPC) ou básica (registro da biblioteca). */
  full: boolean;
  kind: 'npc' | 'monster' | 'item';
  /** Só nos itens: "Arma", "Do mestre"… no lugar de "NPC". */
  tags?: string[];
  name: string;
  subtitle: string;
  imageUrl: string | null;
  href: string;
  archived: boolean;
  visibility: SharedVisibility;
  /** Cartão público da ficha completa, quando já foi liberada. */
  publicCardId: string | null;
}

/** Ficha ou item que a entrada do grupo guarda. */
const entryRef = (entry: LibraryEntry) => entry.creatureId ?? entry.characterId ?? entry.itemId;

// --- Aberto ou fechado, guardado enquanto dura a visita (aba do navegador) ------------------------

const EVENT = 'codexveil:estante';
/** Sem armazenamento (navegação restrita): vale enquanto a página está aberta. */
const memory = new Map<string, string>();
const readOpen = (key: string) => {
  try {
    return window.sessionStorage.getItem(key) ?? memory.get(key) ?? '';
  } catch {
    return memory.get(key) ?? '';
  }
};
/** Grupos e pastas nascem fechados; aqui ficam só os que o mestre abriu nesta visita. */
export function useOpenSections(scope: string) {
  const key = `codexveil:aberto:${scope}`;
  const raw = useSyncExternalStore(
    (notify) => {
      window.addEventListener(EVENT, notify);
      return () => window.removeEventListener(EVENT, notify);
    },
    () => readOpen(key),
    () => '',
  );
  const open = new Set(raw.split(',').filter(Boolean));
  return {
    isOpen: (id: string) => open.has(id),
    toggle: (id: string) => {
      if (!open.delete(id)) open.add(id);
      const value = [...open].join(',');
      memory.set(key, value);
      try {
        window.sessionStorage.setItem(key, value);
      } catch {
        // Fica só na memória.
      }
      window.dispatchEvent(new Event(EVENT));
    },
  };
}

const countText = (total: number) => `${total} ${total === 1 ? 'registro' : 'registros'}`;

/** Cabeçalho de grupo ou pasta que recolhe, aceita cartões arrastados e tem as próprias ações. */
export function ShelfSection({
  title,
  count,
  countLabel,
  folded,
  onToggle,
  onDrop,
  actions,
  hint,
  children,
}: {
  title: ReactNode;
  count: number;
  /** Texto do contador ("3 registros"); ausente, só o número. */
  countLabel?: string;
  folded: boolean;
  onToggle: () => void;
  /** Recebe os ids soltos (separados por vírgula); ausente, a seção não aceita cartões. */
  onDrop?: (data: string) => void;
  actions?: ReactNode;
  hint?: string;
  children: ReactNode;
}) {
  const [over, setOver] = useState(false);
  // Com um subgrupo dentro, quem recebe é a seção mais próxima do cursor, não a de fora.
  const isHere = (event: DragEvent) =>
    event.target instanceof Element &&
    event.target.closest('[data-estante]') === event.currentTarget;
  const drop = onDrop
    ? {
        onDragEnter: (event: DragEvent) => {
          if (event.dataTransfer.types.includes('text/codexveil')) event.preventDefault();
        },
        onDragOver: (event: DragEvent) => {
          if (!event.dataTransfer.types.includes('text/codexveil')) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          setOver(isHere(event));
        },
        onDragLeave: (event: DragEvent) => {
          // Passar por cima de um cartão dentro do grupo não é sair dele.
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
        },
        onDrop: (event: DragEvent) => {
          event.preventDefault();
          setOver(false);
          if (!isHere(event)) return;
          const data = event.dataTransfer.getData('text/codexveil');
          if (data) onDrop(data);
        },
      }
    : {};
  return (
    <section
      {...drop}
      data-estante=""
      className={cx(
        'rounded-lg border p-3 transition-colors',
        over ? 'border-parchment-300 bg-hover' : 'border-line',
      )}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={!folded}
          onClick={onToggle}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"
        >
          <ChevronDown
            className={cx('h-4 w-4 shrink-0 transition-transform', folded && '-rotate-90')}
            aria-hidden="true"
          />
          <span className="truncate font-display text-lg text-fg">{title}</span>
          <Badge tone="neutral">{countLabel ?? count}</Badge>
          {over ? <span className="text-xs text-fg-accent">Solte aqui</span> : null}
        </button>
        {actions}
      </div>
      {folded ? null : (
        <div className="mt-3">
          {hint ? <p className="mb-2 text-xs text-fg-muted">{hint}</p> : null}
          {children}
        </div>
      )}
    </section>
  );
}

/** Nome novo numa linha só (criar e renomear grupo ou pasta). */
export function NameForm({
  label,
  initial = '',
  placeholder,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  label: string;
  initial?: string;
  placeholder?: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim() || busy) return;
        setBusy(true);
        void onSubmit(name.trim()).finally(() => setBusy(false));
      }}
    >
      <input
        aria-label={label}
        autoFocus
        maxLength={60}
        value={name}
        placeholder={placeholder}
        onChange={(event) => setName(event.target.value)}
        className="h-9 min-w-48 flex-1 rounded-md border border-line-strong bg-sunken px-3 text-sm text-fg"
      />
      <Button size="sm" type="submit" loading={busy} disabled={!name.trim()}>
        {submitLabel}
      </Button>
      <Button size="sm" variant="ghost" type="button" onClick={onCancel}>
        Cancelar
      </Button>
    </form>
  );
}

/**
 * Estante de NPCs, inimigos e itens do mestre: os mesmos grupos em todos os filtros, "sem grupo" e, no fim, os mortos e
 * arquivados. Arrasta-se o cartão até o grupo (aberto ou recolhido), ou marcam-se vários e escolhe-se o destino
 * (o caminho de quem usa celular ou teclado).
 */
export function NpcShelf({
  campaignId,
  cards,
  allCards,
  groups,
  monsterLabel,
  canManage,
  searching,
}: {
  campaignId: string;
  cards: ShelfCard[];
  /** Sem o filtro da busca: a seleção e as contagens valem para todos. */
  allCards: ShelfCard[];
  groups: LibraryFolder[];
  /** "Inimigo", "Monstro", "Ameaça"… conforme o sistema. */
  monsterLabel: string;
  canManage: boolean;
  searching: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [confirm, dialog] = useConfirm();
  const { isOpen, toggle } = useOpenSections(`estante:${campaignId}`);
  /** Criando um grupo: `''` = principal; id = subgrupo dele. */
  const [creating, setCreating] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [selecting, setSelecting] = useState(false);

  const run = async (work: () => Promise<unknown>, done: string) => {
    try {
      await work();
      toast({ tone: 'success', title: done });
      router.refresh();
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'Não deu certo',
        description: failureMessage(error, 'Tente novamente.'),
      });
    }
  };
  const client = () => getSupabaseBrowserClient();

  // O que acabou de ser solto já aparece no lugar novo; o servidor confirma em seguida.
  const [moved, setMoved] = useState<Record<string, string | null>>({});
  const [seenGroups, setSeenGroups] = useState(groups);
  if (seenGroups !== groups) {
    setSeenGroups(groups);
    setMoved({});
  }
  const savedGroupOf = (cardId: string) =>
    groups.find((group) => group.entries.some((entry) => entryRef(entry) === cardId)) ?? null;
  const groupOf = (cardId: string) =>
    cardId in moved
      ? (groups.find((group) => group.id === moved[cardId]) ?? null)
      : savedGroupOf(cardId);
  const place = async (chosen: readonly ShelfCard[], target: LibraryFolder | null) => {
    for (const card of chosen) {
      if (target)
        await addLibraryEntry(
          client(),
          target,
          card.kind === 'item'
            ? { itemId: card.id }
            : card.full
              ? { characterId: card.id }
              : { creatureId: card.id },
        );
      else {
        const entry = groups
          .flatMap((group) => group.entries)
          .find((item) => entryRef(item) === card.id);
        if (entry) await removeLibraryEntry(client(), entry.id);
      }
    }
  };
  const move = (ids: readonly string[], groupId: string | null) => {
    const chosen = allCards.filter(
      (card) => ids.includes(card.id) && (groupOf(card.id)?.id ?? null) !== groupId,
    );
    if (!chosen.length) return;
    const places = (value: (card: ShelfCard) => string | null) =>
      Object.fromEntries(chosen.map((card) => [card.id, value(card)]));
    const before = places((card) => groupOf(card.id)?.id ?? null);
    setMoved((current) => ({ ...current, ...places(() => groupId) }));
    const target = groups.find((group) => group.id === groupId) ?? null;
    void run(
      async () => {
        try {
          await place(chosen, target);
        } catch (error) {
          setMoved((current) => ({ ...current, ...before }));
          throw error;
        }
        setPicked(new Set());
        setSelecting(false);
      },
      target
        ? `${chosen.length === 1 ? chosen[0]!.name : `${chosen.length} registros`} em “${target.name}”.`
        : 'Fora dos grupos.',
    );
  };

  const setArchived = (card: ShelfCard, archived: boolean) =>
    run(
      () =>
        card.full
          ? setCharacterNpcState(client(), card.id, { archived })
          : setCreatureArchived(client(), card.id, archived),
      archived
        ? `${card.name} foi para “Mortos e arquivados”. A ficha continua inteira.`
        : `${card.name} voltou para a lista.`,
    );
  const setKind = (card: ShelfCard, kind: 'npc' | 'monster') =>
    run(
      () =>
        card.full
          ? setCharacterNpcState(client(), card.id, { kind })
          : setCreatureKind(client(), card.id, kind),
      `${card.name} agora é ${kind === 'npc' ? 'NPC' : monsterLabel}. A ficha é a mesma.`,
    );

  const menuOf = (card: ShelfCard): MenuItem[] => [
    ...(card.kind !== 'item'
      ? [
          {
            label: card.kind === 'npc' ? `Virar ${monsterLabel}` : 'Virar NPC',
            icon:
              card.kind === 'npc' ? (
                <Skull className="h-4 w-4" aria-hidden="true" />
              ) : (
                <UserRound className="h-4 w-4" aria-hidden="true" />
              ),
            onSelect: () => void setKind(card, card.kind === 'npc' ? 'monster' : 'npc'),
          },
          {
            label: card.archived ? 'Desmarcar morto/arquivado' : 'Marcar como morto (arquivar)',
            icon: <Skull className="h-4 w-4" aria-hidden="true" />,
            onSelect: () => void setArchived(card, !card.archived),
          },
        ]
      : []),
    ...(groupOf(card.id)
      ? [{ label: 'Tirar do grupo', onSelect: () => move([card.id], null) }]
      : []),
  ];

  const pick = (card: ShelfCard) =>
    setPicked((current) => {
      const next = new Set(current);
      if (!next.delete(card.id)) next.add(card.id);
      return next;
    });
  const renderCard = (card: ShelfCard) => (
    <li key={card.id}>
      <div
        draggable={canManage}
        onDragStart={(event) => {
          // Arrastar uma das marcadas leva todas as marcadas.
          event.dataTransfer.setData(
            'text/codexveil',
            picked.has(card.id) ? [...picked].join(',') : card.id,
          );
          event.dataTransfer.effectAllowed = 'move';
        }}
        className={cx(
          'relative flex h-full items-start gap-1 rounded-lg border bg-card shadow-card transition-colors hover:bg-raised',
          picked.has(card.id)
            ? 'border-parchment-300'
            : 'border-line hover:border-parchment-400/40',
        )}
      >
        {selecting ? (
          <input
            type="checkbox"
            aria-label={`Selecionar ${card.name}`}
            checked={picked.has(card.id)}
            onChange={() => pick(card)}
            className="relative z-[1] mt-5 ml-3 h-4 w-4 accent-wine-500"
          />
        ) : null}
        <Link
          href={card.href as Route}
          draggable={false}
          onClick={(event) => {
            // Escolhendo vários, o toque no cartão marca em vez de sair da página.
            if (!selecting) return;
            event.preventDefault();
            pick(card);
          }}
          // O `after` estende o link ao cartão inteiro. Os botões vêm depois e ficam por cima sem
          // z-index: com ele, o menu aberto passaria por baixo dos botões do cartão seguinte.
          className={cx(
            "flex min-w-0 flex-1 gap-3 rounded-lg p-3 after:absolute after:inset-0 after:rounded-lg after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-parchment-300",
            card.archived && 'opacity-70',
          )}
        >
          <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-wine-950 text-parchment-300">
            {card.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL assinada e temporária do Storage.
              <img
                src={card.imageUrl}
                alt=""
                draggable={false}
                className={cx('h-full w-full object-cover', card.archived && 'grayscale')}
              />
            ) : card.kind === 'item' ? (
              <Package className="h-6 w-6" aria-hidden="true" />
            ) : card.kind === 'npc' ? (
              <UserRound className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Skull className="h-6 w-6" aria-hidden="true" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 font-display text-lg leading-tight break-words text-fg-accent">
              {card.name}
            </span>
            {card.subtitle ? (
              <span className="block truncate text-sm text-fg-secondary">{card.subtitle}</span>
            ) : null}
            <span className="mt-1 flex flex-wrap gap-1.5">
              {(card.tags ?? [card.kind === 'npc' ? 'NPC' : monsterLabel]).map((tag) => (
                <Badge key={tag} tone="neutral">
                  {tag}
                </Badge>
              ))}
              {card.full ? <Badge tone="neutral">Ficha completa</Badge> : null}
              {card.archived ? <Badge tone="danger">Morto/arquivado</Badge> : null}
              {card.visibility === 'gm' ? (
                <Badge tone="warning" icon={<EyeOff className="h-3 w-3" aria-hidden="true" />}>
                  Oculto
                </Badge>
              ) : card.full ? (
                <Badge tone="success">Liberado (só nome e descrição)</Badge>
              ) : null}
            </span>
          </span>
        </Link>
        {canManage ? (
          <div className="pointer-events-none relative flex shrink-0 flex-col items-end gap-1 p-2 *:pointer-events-auto">
            {menuOf(card).length ? (
              <MenuButton label={`Opções de ${card.name}`} items={menuOf(card)} />
            ) : null}
            {card.kind === 'item' ? (
              <ItemVisibilityToggle
                itemId={card.id}
                name={card.name}
                visibility={card.visibility}
              />
            ) : card.full ? (
              <NpcSheetRelease
                campaignId={campaignId}
                characterId={card.id}
                name={card.name}
                subtitle={card.subtitle}
                creatureId={card.publicCardId}
                released={card.visibility === 'members'}
              />
            ) : (
              <VisibilityToggle
                creatureId={card.id}
                name={card.name}
                visibility={card.visibility}
              />
            )}
          </div>
        ) : null}
      </div>
    </li>
  );
  const grid = (list: ShelfCard[], empty: string) =>
    list.length ? (
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">{list.map(renderCard)}</ul>
    ) : (
      <p className="text-sm text-fg-muted">{empty}</p>
    );

  const alive = cards.filter((card) => !card.archived);
  const archived = cards.filter((card) => card.archived);
  const loose = alive.filter((card) => !groupOf(card.id));

  const parentOf = (group: LibraryFolder) =>
    groups.find((entry) => entry.id === group.parentId) ?? null;
  const topGroups = groups.filter((group) => !parentOf(group));
  const childrenOf = (groupId: string) => groups.filter((group) => group.parentId === groupId);
  const insideOf = (group: LibraryFolder) =>
    alive.filter((card) => groupOf(card.id)?.id === group.id);

  const newGroupForm = (parent: LibraryFolder | null) => (
    <NameForm
      label={parent ? `Nome do subgrupo de ${parent.name}` : 'Nome do grupo'}
      placeholder={parent ? `Ex.: Elite ${parent.name}`.slice(0, 60) : 'Ex.: MaxTac, Equipe rival'}
      submitLabel={parent ? 'Criar subgrupo' : 'Criar grupo'}
      onCancel={() => setCreating(null)}
      onSubmit={(name) =>
        run(
          () =>
            createLibraryFolder(client(), campaignId, {
              kind: 'grupo',
              name,
              parentId: parent?.id ?? null,
            }),
          `${parent ? 'Subgrupo' : 'Grupo'} “${name}” criado. Arraste as fichas e os itens para dentro dele.`,
        ).then(() => setCreating(null))
      }
    />
  );
  const nest = (group: LibraryFolder, parent: LibraryFolder | null) =>
    void run(
      () => updateLibraryFolder(client(), group.id, { parentId: parent?.id ?? null }),
      parent
        ? `“${group.name}” agora fica dentro de “${parent.name}”.`
        : `“${group.name}” voltou a ser um grupo principal.`,
    );
  const groupMenu = (group: LibraryFolder): MenuItem[] => {
    const parent = parentOf(group);
    const children = childrenOf(group.id);
    return [
      ...(parent
        ? [{ label: `Tirar de dentro de “${parent.name}”`, onSelect: () => nest(group, null) }]
        : [
            {
              label: 'Novo subgrupo',
              icon: <FolderPlus className="h-4 w-4" aria-hidden="true" />,
              onSelect: () => {
                if (!isOpen(group.id)) toggle(group.id);
                setCreating(group.id);
              },
            },
          ]),
      // Um nível só: quem já tem subgrupos não entra em outro.
      ...(children.length
        ? []
        : topGroups
            .filter((target) => target.id !== group.id && target.id !== group.parentId)
            .map((target) => ({
              label: `Pôr dentro de “${target.name}”`,
              onSelect: () => nest(group, target),
            }))),
      {
        label: 'Renomear',
        icon: <Pencil className="h-4 w-4" aria-hidden="true" />,
        onSelect: () => setRenaming(group.id),
      },
      {
        label: 'Apagar o grupo',
        tone: 'danger',
        icon: <Trash2 className="h-4 w-4" aria-hidden="true" />,
        onSelect: () =>
          void confirm({
            title: `Apagar o grupo “${group.name}”?`,
            description: `Só o grupo some. O que está dentro volta para “Sem grupo”${children.length ? ', e os subgrupos viram grupos principais' : ''}.`,
            confirmLabel: 'Apagar o grupo',
          }).then((ok) => {
            if (ok)
              void run(
                () => deleteLibraryFolder(client(), group.id),
                'Grupo apagado. O que estava nele continua aqui.',
              );
          }),
      },
    ];
  };
  const renderGroup = (group: LibraryFolder): ReactNode => {
    const inside = insideOf(group);
    const children = childrenOf(group.id);
    const total = children.reduce((sum, child) => sum + insideOf(child).length, inside.length);
    // O grupo é o mesmo em todos os filtros: avisa quando o que há nele é de outro tipo.
    const elsewhere = group.entries.filter((entry) => {
      const id = entryRef(entry);
      return id !== null && !(id in moved) && !allCards.some((card) => card.id === id);
    }).length;
    // Na busca, só aparece o grupo que tem resultado.
    if (searching && !total) return null;
    if (renaming === group.id)
      return (
        <div key={group.id} className="rounded-lg border border-line p-3">
          <NameForm
            label={`Novo nome de ${group.name}`}
            initial={group.name}
            submitLabel="Salvar"
            onCancel={() => setRenaming(null)}
            onSubmit={(name) =>
              run(() => updateLibraryFolder(client(), group.id, { name }), 'Grupo renomeado.').then(
                () => setRenaming(null),
              )
            }
          />
        </div>
      );
    return (
      <ShelfSection
        key={group.id}
        title={group.name}
        count={total}
        countLabel={`${countText(total)}${elsewhere ? ` + ${elsewhere} de outro tipo` : ''}`}
        folded={!searching && !isOpen(group.id)}
        onToggle={() => toggle(group.id)}
        {...(canManage ? { onDrop: (ids: string) => move(ids.split(','), group.id) } : {})}
        actions={
          canManage ? (
            <MenuButton label={`Opções do grupo ${group.name}`} items={groupMenu(group)} />
          ) : null
        }
      >
        <div className="flex flex-col gap-3">
          {inside.length || !children.length
            ? grid(
                inside,
                elsewhere
                  ? `Nada deste tipo aqui. Em “Todos” ${elsewhere === 1 ? 'aparece o outro registro' : `aparecem os outros ${elsewhere} registros`} do grupo.`
                  : 'Vazio. Arraste fichas ou itens para cá.',
              )
            : null}
          {children.map(renderGroup)}
          {creating === group.id ? newGroupForm(group) : null}
        </div>
      </ShelfSection>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {dialog}
      {canManage ? (
        <div className="flex flex-wrap items-center gap-2">
          {creating === '' ? (
            newGroupForm(null)
          ) : (
            <>
              <Button
                size="sm"
                variant="secondary"
                icon={<FolderPlus className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setCreating('')}
              >
                Novo grupo
              </Button>
              <Button
                size="sm"
                variant={selecting ? 'primary' : 'ghost'}
                aria-pressed={selecting}
                onClick={() => {
                  setSelecting(!selecting);
                  setPicked(new Set());
                }}
              >
                {selecting ? 'Cancelar seleção' : 'Selecionar várias'}
              </Button>
              {selecting ? (
                <select
                  aria-label="Mover as selecionadas para"
                  value=""
                  disabled={!picked.size}
                  onChange={(event) =>
                    move([...picked], event.target.value === 'nenhum' ? null : event.target.value)
                  }
                  className="h-9 rounded-md border border-line-strong bg-sunken px-2 text-sm text-fg disabled:opacity-60"
                >
                  <option value="" disabled>
                    {picked.size ? `Mover ${picked.size} para…` : 'Marque as fichas'}
                  </option>
                  {topGroups
                    .flatMap((group) => [group, ...childrenOf(group.id)])
                    .map((group) => (
                      <option key={group.id} value={group.id}>
                        {parentOf(group) ? `${parentOf(group)!.name} › ${group.name}` : group.name}
                      </option>
                    ))}
                  <option value="nenhum">Sem grupo</option>
                </select>
              ) : (
                <span className="text-xs text-fg-muted">
                  Para mudar de grupo, arraste o cartão até o grupo (vale para grupo fechado).
                </span>
              )}
            </>
          )}
        </div>
      ) : null}

      {topGroups.map(renderGroup)}

      {groups.length ? (
        searching && !loose.length ? null : (
          <ShelfSection
            title="Sem grupo"
            count={loose.length}
            countLabel={countText(loose.length)}
            // O que ainda não foi guardado fica à vista: aqui o registro é de quem FECHOU.
            folded={!searching && isOpen('sem-grupo-fechado')}
            onToggle={() => toggle('sem-grupo-fechado')}
            {...(canManage ? { onDrop: (ids: string) => move(ids.split(','), null) } : {})}
          >
            {grid(loose, 'Tudo está em algum grupo.')}
          </ShelfSection>
        )
      ) : (
        grid(loose, 'Nada ativo nesta lista.')
      )}

      {archived.length ? (
        <ShelfSection
          title="Mortos e arquivados"
          count={archived.length}
          countLabel={countText(archived.length)}
          folded={!searching && !isOpen('arquivados')}
          onToggle={() => toggle('arquivados')}
          hint="Fora da lista principal, do combate e do mapa. A ficha continua inteira: abra os três pontinhos para trazer de volta."
        >
          {grid(archived, '')}
        </ShelfSection>
      ) : null}
    </div>
  );
}
