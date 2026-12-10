'use client';

import { useState } from 'react';

interface HpChange {
  id: number;
  delta: number;
}

/**
 * Acompanha as mudanças de um valor de vida e devolve as mais recentes (dano negativo, cura
 * positiva). A primeira renderização não conta: abrir a ficha não mostra número nenhum.
 */
export function useHpChanges(value: number) {
  const [state, setState] = useState<{ previous: number; seq: number; items: HpChange[] }>({
    previous: value,
    seq: 0,
    items: [],
  });
  // Valor novo vindo das props: registra a diferença durante a renderização (padrão do React
  // para estado derivado de props, sem efeito nem renderização extra).
  if (value !== state.previous) {
    const seq = state.seq + 1;
    setState({
      previous: value,
      seq,
      items: [...state.items.slice(-2), { id: seq, delta: value - state.previous }],
    });
  }
  const dismiss = (id: number) =>
    setState((current) => ({ ...current, items: current.items.filter((item) => item.id !== id) }));
  return { items: state.items, dismiss };
}

/** Números que sobem da barra: vermelho no dano, verde na cura. Some sozinho. */
export function HpChangeFloats({
  items,
  dismiss,
}: {
  items: readonly HpChange[];
  dismiss: (id: number) => void;
}) {
  return (
    <>
      {items.map((item) => (
        <span
          key={item.id}
          className="hp-float"
          data-kind={item.delta < 0 ? 'damage' : 'heal'}
          aria-hidden="true"
          onAnimationEnd={() => dismiss(item.id)}
        >
          {item.delta > 0 ? `+${item.delta}` : item.delta}
        </span>
      ))}
    </>
  );
}

/** Clarão na barra a cada mudança (a chave reinicia a animação). */
export function HpFlash({ change }: { change: HpChange | undefined }) {
  if (!change) return null;
  return (
    <span
      key={change.id}
      className="hp-flash"
      data-kind={change.delta < 0 ? 'damage' : 'heal'}
      aria-hidden="true"
    />
  );
}
