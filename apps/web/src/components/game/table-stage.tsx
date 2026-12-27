'use client';

import { ChevronDown, ChevronUp, PanelsTopLeft, X } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cx } from '@/lib/cx';

/** Registro do "palco" dentro do mapa: o mapa põe o encaixe, a mesa põe os painéis nele. */
const SlotContext = createContext<((element: HTMLDivElement | null) => void) | null>(null);

/**
 * Encaixe dos painéis flutuantes, posto pelo mapa (mestre e jogador) por cima do tabuleiro.
 * Fora da aba Jogo (sem palco) não desenha nada.
 */
export function StageSlot() {
  const register = useContext(SlotContext);
  if (!register) return null;
  return (
    <div ref={register} data-stage-slot className="pointer-events-none absolute inset-0 z-20" />
  );
}

const WIDE = '(min-width: 1280px)';
function subscribeWide(callback: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
}
const useWide = () =>
  useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );

export interface StagePanel {
  id: string;
  title: string;
  content: ReactNode;
  /** O painel é um atalho: a mesma coisa, inteira, mora nesta outra tela. */
  shortcut?: { href: Route; label: string };
}

type Saved = { closed: string[]; chip: string | null; mapOnly: boolean };

function ShortcutNote({ shortcut }: { shortcut: StagePanel['shortcut'] }) {
  if (!shortcut) return null;
  return (
    <p className="mb-2 text-xs text-fg-muted">
      Atalho.{' '}
      <Link href={shortcut.href} className="text-fg-accent underline underline-offset-4">
        {shortcut.label}
      </Link>
    </p>
  );
}

/**
 * Aba Jogo na organização C: o mapa ocupa a tela e os painéis flutuam por cima (para o jogador,
 * "Minha ficha" à esquerda; à direita, em coluna, o mural de rolagens, a mesa de dados embaixo dele e
 * o combate logo em seguida, sem um cobrir o outro), com a faixa de
 * iniciativa e os chips (grupo, cena, roteiro…) embaixo. Cada painel recolhe e o estado fica
 * guardado por campanha. Em telas estreitas (ou sem mapa), os mesmos painéis ficam empilhados
 * abaixo do mapa. Só a cor muda de sistema para sistema; a organização é a mesma.
 */
export function TableStage({
  storageKey,
  map,
  left,
  right,
  strip,
  chips,
  note,
}: {
  storageKey: string;
  map: ReactNode;
  left?: StagePanel | null;
  /** Coluna da direita, de cima para baixo. */
  right: (StagePanel & { size?: 'fit' })[];
  /** Faixa de iniciativa, centralizada embaixo do mapa. */
  strip?: ReactNode;
  chips: StagePanel[];
  /** Linha curta no canto de baixo (objetivo, névoa…). */
  note?: ReactNode;
}) {
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const wide = useWide();
  const [saved, setSaved] = useState<Saved>({ closed: [], chip: null, mapOnly: false });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = JSON.parse(localStorage.getItem(storageKey) ?? '{}') as Partial<Saved>;
        setSaved({
          closed: stored.closed ?? [],
          chip: stored.chip ?? null,
          mapOnly: stored.mapOnly === true,
        });
      } catch {
        // Armazenamento bloqueado: começa tudo aberto.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storageKey]);

  const update = (change: (current: Saved) => Saved) =>
    setSaved((current) => {
      const next = change(current);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Sem armazenamento: o layout só não fica salvo.
      }
      return next;
    });
  const toggle = (id: string) =>
    update((current) => ({
      ...current,
      closed: current.closed.includes(id)
        ? current.closed.filter((entry) => entry !== id)
        : [...current.closed, id],
    }));
  const openChip = chips.find((chip) => chip.id === saved.chip) ?? null;

  /** `fit`: a altura do conteúdo (mesa de dados); os demais dividem o resto e rolam por dentro. */
  const floating = (panel: StagePanel & { size?: 'fit' }) => {
    const closed = saved.closed.includes(panel.id);
    if (closed)
      return (
        <button
          key={panel.id}
          type="button"
          onClick={() => toggle(panel.id)}
          className={cx(
            'pointer-events-auto flex shrink-0 items-center gap-1 rounded-full border border-line bg-card/95 min-h-9 pointer-coarse:min-h-11 px-3 py-1.5 text-xs font-semibold tracking-wide text-fg-accent uppercase shadow-lg backdrop-blur',
          )}
        >
          {panel.title}
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      );
    return (
      <section
        key={panel.id}
        aria-label={panel.title}
        className={cx(
          'pointer-events-auto flex w-full flex-col rounded-lg border border-line bg-card/95 shadow-2xl backdrop-blur',
          panel.size === 'fit' ? 'shrink-0' : 'min-h-24 flex-initial',
        )}
      >
        <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
          <h3 className="text-xs font-semibold tracking-[0.18em] text-fg-accent uppercase">
            {panel.title}
          </h3>
          <button
            type="button"
            onClick={() => toggle(panel.id)}
            className="-my-2 flex min-h-9 items-center gap-1 text-xs text-fg-muted hover:text-fg pointer-coarse:min-h-11"
          >
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            recolher
          </button>
        </header>
        <div className="min-h-0 overflow-auto p-3">
          <ShortcutNote shortcut={panel.shortcut} />
          {panel.content}
        </div>
      </section>
    );
  };

  const chipRow = (
    <div
      className="pointer-events-auto flex flex-wrap justify-center gap-2"
      role="toolbar"
      aria-label="Painéis da mesa"
    >
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          aria-pressed={saved.chip === chip.id}
          onClick={() =>
            update((current) => ({ ...current, chip: current.chip === chip.id ? null : chip.id }))
          }
          className={cx(
            'min-h-9 rounded-md border px-3 py-1.5 text-sm shadow-lg backdrop-blur transition-colors pointer-coarse:min-h-11',
            saved.chip === chip.id
              ? 'border-wine-400 bg-wine-700 text-white'
              : 'border-line bg-card/95 text-fg-secondary hover:text-fg',
          )}
        >
          {chip.title}
        </button>
      ))}
    </div>
  );

  const mapOnlyButton = (
    <button
      type="button"
      aria-pressed={saved.mapOnly}
      onClick={() => update((current) => ({ ...current, mapOnly: !current.mapOnly }))}
      className="pointer-events-auto flex min-h-9 items-center gap-1.5 rounded-md border border-line bg-card/95 px-3 py-1.5 text-sm text-fg-secondary shadow-lg backdrop-blur hover:text-fg pointer-coarse:min-h-11"
    >
      <PanelsTopLeft className="h-4 w-4" aria-hidden="true" />
      {saved.mapOnly ? 'Mostrar painéis' : 'Só o mapa'}
    </button>
  );

  const overlay = saved.mapOnly ? (
    <div className="pointer-events-none absolute right-2 bottom-2 left-2 flex flex-col items-center gap-2">
      {strip ? <div className="pointer-events-auto max-w-full">{strip}</div> : null}
      {mapOnlyButton}
    </div>
  ) : (
    <>
      {left ? (
        <div className="pointer-events-none absolute top-2 bottom-24 left-2 flex w-[22rem] flex-col items-start">
          {floating(left)}
        </div>
      ) : null}
      {/* Uma coluna só: mural, mesa de dados e combate dividem a altura e nunca se cobrem. */}
      <div className="pointer-events-none absolute top-14 right-2 bottom-2 flex w-[22rem] flex-col items-end gap-2">
        {right.map(floating)}
      </div>
      <div
        className={cx(
          'pointer-events-none absolute right-[23.5rem] bottom-2 flex flex-col items-center gap-2',
          left ? 'left-[23.5rem]' : 'left-2',
        )}
      >
        {openChip ? (
          <section
            aria-label={openChip.title}
            className="pointer-events-auto flex max-h-[min(26rem,50%)] w-[min(40rem,100%)] flex-col rounded-lg border border-line bg-card/95 shadow-2xl backdrop-blur"
          >
            <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
              <h3 className="text-xs font-semibold tracking-[0.18em] text-fg-accent uppercase">
                {openChip.title}
              </h3>
              <button
                type="button"
                aria-label={`Fechar ${openChip.title}`}
                onClick={() => update((current) => ({ ...current, chip: null }))}
                className="-my-2 flex min-h-9 min-w-9 items-center justify-center text-fg-muted hover:text-fg pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </header>
            <div className="min-h-0 overflow-auto p-3">
              <ShortcutNote shortcut={openChip.shortcut} />
              {openChip.content}
            </div>
          </section>
        ) : null}
        {strip ? <div className="pointer-events-auto max-w-full">{strip}</div> : null}
        {chipRow}
        {mapOnlyButton}
        {note ? (
          <div className="pointer-events-auto self-start rounded-md border border-line bg-card/90 px-3 py-1 text-xs text-fg-secondary">
            {note}
          </div>
        ) : null}
      </div>
    </>
  );

  // Telas estreitas ou sem mapa: os mesmos painéis em coluna, abaixo do mapa.
  const stacked = (
    <div className="flex flex-col gap-3">
      {strip}
      {[left, ...right, ...chips]
        .filter((panel): panel is StagePanel => Boolean(panel))
        .map((panel) => {
          // Combate/ficha e mural abrem por padrão; os chips só o escolhido.
          const isChip = chips.includes(panel);
          const isOpen = isChip ? saved.chip === panel.id : !saved.closed.includes(panel.id);
          return (
            <details
              key={panel.id}
              open={isOpen}
              onToggle={(event) => {
                const open = event.currentTarget.open;
                if (open === isOpen) return;
                if (isChip) update((current) => ({ ...current, chip: open ? panel.id : null }));
                else toggle(panel.id);
              }}
              className="rounded-lg border border-line bg-card p-3"
            >
              <summary className="min-h-6 cursor-pointer text-xs font-semibold tracking-[0.18em] text-fg-accent uppercase pointer-coarse:py-3">
                {panel.title}
              </summary>
              <div className="mt-3 min-w-0">
                <ShortcutNote shortcut={panel.shortcut} />
                {panel.content}
              </div>
            </details>
          );
        })}
      {note ? <p className="text-xs text-fg-muted">{note}</p> : null}
    </div>
  );

  const floatingOn = wide && slot !== null;
  return (
    <SlotContext.Provider value={setSlot}>
      <div className="flex min-w-0 flex-col gap-4" data-table-stage>
        {map}
        {floatingOn ? createPortal(overlay, slot) : stacked}
      </div>
    </SlotContext.Provider>
  );
}
