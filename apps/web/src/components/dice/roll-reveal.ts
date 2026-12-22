'use client';

/**
 * Segura o resultado até os dados 3D pararem: mural, cartão "última rolagem", ficha e ações do
 * turno só mostram o número depois que a caixinha (ou a mesa grande) termina a animação, nunca
 * antes.
 *
 *   * `expectRoll`: alguém na página soube de uma rolagem nova; esconde enquanto a caixinha ou a
 *     mesa não a pega. Se nenhuma pegar (sem conexão ao vivo), solta em `PICKUP_MS`.
 *   * `rollingRoll`: a caixinha ou a mesa pegou; só ela solta. `STUCK_MS` é a salvaguarda.
 *   * `revealRoll`: os dados pararam (ou a rolagem não terá animação); libera.
 *   * `waitRevealed`: quem rolou espera por isso para mostrar e para seguir (dano, próximo teste).
 */
import { useSyncExternalStore } from 'react';

const PICKUP_MS = 6_000;
const STUCK_MS = 45_000;

const hidden = new Map<string, number>();
const rolling = new Set<string>();
const revealed = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

function emit() {
  version += 1;
  for (const listener of [...listeners]) listener();
}

function hold(key: string, ms: number) {
  if (revealed.has(key)) return;
  const known = hidden.has(key);
  window.clearTimeout(hidden.get(key));
  hidden.set(
    key,
    window.setTimeout(() => revealRoll(key), ms),
  );
  if (!known) emit();
}

/** Alguém nesta página vai animar a rolagem? A mesa grande não mostra as secretas. */
function willAnimate(secret: boolean): boolean {
  const page = document.documentElement.dataset;
  return page.diceTray === 'on' || (page.diceTable === 'on' && !secret);
}

export function expectRoll(key: string, secret = false) {
  if (hidden.has(key) || !willAnimate(secret)) return;
  hold(key, PICKUP_MS);
}

export function rollingRoll(key: string) {
  if (!revealed.has(key)) rolling.add(key);
  hold(key, STUCK_MS);
}

/** Já está sendo animada por uma caixinha desta página, ou já foi mostrada. */
export const isTaken = (key: string) => rolling.has(key) || revealed.has(key);

export function revealRoll(key: string) {
  window.clearTimeout(hidden.get(key));
  hidden.delete(key);
  rolling.delete(key);
  if (revealed.has(key)) return;
  revealed.add(key);
  emit();
}

/** Espera os dados desta rolagem pararem; na hora, se nada na página vai animá-la. */
export function waitRevealed(key: string, secret = false): Promise<void> {
  expectRoll(key, secret);
  if (!hidden.has(key)) return Promise.resolve();
  return new Promise((resolve) => {
    const check = () => {
      if (hidden.has(key)) return;
      listeners.delete(check);
      resolve();
    };
    listeners.add(check);
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Versão do estado (muda a cada rolagem segurada ou liberada) e a consulta de quem está oculto. */
export function useHiddenRolls(): (key: string | null) => boolean {
  useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
  return (key) => key !== null && hidden.has(key);
}
