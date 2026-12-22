'use client';

/**
 * Caminho de volta das ramificações: cada pulo guarda de onde o mestre saiu, e "Voltar" desfaz um
 * por vez. Fica na aba do navegador (sessionStorage), por sessão da campanha, para valer também ao
 * trocar de quadro ou passar pela aba Sessão.
 */
import { useSyncExternalStore } from 'react';

export interface BoardView {
  x: number;
  y: number;
  zoom: number;
}

export type BranchOrigin =
  { kind: 'cartao'; boardId: string; itemId: string } | { kind: 'bloco'; blockId: string };

export interface BranchStep {
  from: BranchOrigin;
  /** Endereço da página de onde saiu (caminho e busca). */
  page: string;
  /** Posição e zoom do quadro na hora do pulo. */
  view: BoardView | null;
}

const LIMIT = 50;
const key = (sessionId: string) => `codexveil:quadro-volta:${sessionId}`;
const listeners = new Set<() => void>();
const memory = new Map<string, string>();

function read(sessionId: string): string {
  try {
    return window.sessionStorage.getItem(key(sessionId)) ?? memory.get(sessionId) ?? '';
  } catch {
    return memory.get(sessionId) ?? '';
  }
}

export function parseSteps(raw: string): BranchStep[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? (value as BranchStep[]) : [];
  } catch {
    return [];
  }
}

function write(sessionId: string, steps: readonly BranchStep[]) {
  const raw = steps.length ? JSON.stringify(steps.slice(-LIMIT)) : '';
  memory.set(sessionId, raw);
  try {
    window.sessionStorage.setItem(key(sessionId), raw);
  } catch {
    // Sem armazenamento: vale a memória desta página.
  }
  for (const listener of [...listeners]) listener();
}

export const pushStep = (sessionId: string, step: BranchStep) =>
  write(sessionId, [...parseSteps(read(sessionId)), step]);

export function popStep(sessionId: string): BranchStep | null {
  const steps = parseSteps(read(sessionId));
  const last = steps.pop() ?? null;
  write(sessionId, steps);
  return last;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Quantos pulos há para desfazer nesta sessão. */
export const useBranchDepth = (sessionId: string) =>
  parseSteps(
    useSyncExternalStore(
      subscribe,
      () => read(sessionId),
      () => '',
    ),
  ).length;

/** O quadro aberto na página, que leva a um cartão sem recarregar. */
export interface OpenBoard {
  boardId: string;
  view: () => BoardView;
  /** Centraliza o cartão, ou volta à posição pedida. `false` se ele não está neste quadro. */
  show: (itemId: string, view?: BoardView | null) => boolean;
}
let board: OpenBoard | null = null;

export function registerBoard(next: OpenBoard): () => void {
  board = next;
  return () => {
    if (board === next) board = null;
  };
}
export const openBoard = () => board;

/** Endereço que reabre a página de origem já no cartão ou no bloco de onde o mestre saiu. */
export function stepHref({ from, page }: BranchStep): string {
  const url = new URL(page, 'https://codexveil.invalid');
  if (from.kind === 'cartao') {
    url.searchParams.set('quadro', from.boardId);
    url.searchParams.set('cartao', from.itemId);
  } else {
    url.searchParams.delete('cartao');
    url.hash = `bloco-${from.blockId}`;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
