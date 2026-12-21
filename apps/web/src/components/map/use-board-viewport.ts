'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { CELL } from './map-board';

const STEP = 1.15;

/**
 * Zoom e tela cheia do tabuleiro: a roda do mouse aproxima/afasta mantendo o ponto sob o cursor
 * no lugar, e a tela cheia ajusta o zoom para o mapa inteiro caber (volta ao zoom anterior ao sair).
 * A tela cheia ocupa a janela por CSS (o componente aplica `fullscreen`) e também pede a tela
 * cheia do navegador quando ele deixa; Esc ou o botão saem. Ao abrir, o mapa se enquadra na área
 * assim que ela tem tamanho de verdade (não antes do layout).
 */
export function useBoardViewport({
  boardAreaRef,
  scrollRef,
  cols,
  rows,
  min,
  max,
}: {
  /** Elemento que vai para a tela cheia. */
  boardAreaRef: RefObject<HTMLDivElement | null>;
  /** Área com rolagem que contém o tabuleiro. */
  scrollRef: RefObject<HTMLDivElement | null>;
  cols: number;
  rows: number;
  min: number;
  max: number;
}) {
  const [zoom, setZoomState] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const beforeFullscreen = useRef(1);
  // Ponto que deve continuar sob o cursor depois do próximo zoom (fração do tabuleiro + posição na tela).
  const anchor = useRef<{ fx: number; fy: number; x: number; y: number } | null>(null);
  const clamp = useCallback((value: number) => Math.min(max, Math.max(min, value)), [min, max]);
  const setZoom = useCallback(
    (update: (value: number) => number) => setZoomState((value) => clamp(update(value))),
    [clamp],
  );

  const fit = useCallback(() => {
    const scroll = scrollRef.current;
    if (!scroll || !cols || !rows) return;
    setZoomState(
      clamp(Math.min(scroll.clientWidth / (cols * CELL), scroll.clientHeight / (rows * CELL))),
    );
  }, [scrollRef, cols, rows, clamp]);

  const zoomRef = useRef(zoom);
  const fullscreenRef = useRef(false);

  const exitFullscreen = useCallback(() => {
    if (!fullscreenRef.current) return;
    fullscreenRef.current = false;
    setFullscreen(false);
    setZoomState(beforeFullscreen.current);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }, []);

  const enterFullscreen = useCallback(() => {
    if (fullscreenRef.current) return;
    fullscreenRef.current = true;
    beforeFullscreen.current = zoomRef.current;
    setFullscreen(true);
    // Tela cheia do navegador quando ele permite; sem ela, a área já ocupa a janela por CSS.
    const area = boardAreaRef.current;
    if (area?.requestFullscreen && !document.fullscreenElement)
      void area.requestFullscreen().catch(() => undefined);
    // Espera o novo layout para medir a área e enquadrar o mapa inteiro.
    requestAnimationFrame(() => requestAnimationFrame(fit));
  }, [boardAreaRef, fit]);

  useEffect(() => {
    // Esc na tela cheia do navegador sai dela: sai também da tela cheia da página.
    const sync = () => {
      if (!document.fullscreenElement) exitFullscreen();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && fullscreenRef.current && !document.fullscreenElement)
        exitFullscreen();
    };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('keydown', onKey);
    };
  }, [exitFullscreen]);

  // Sem rolagem da página por trás do mapa em tela cheia.
  useEffect(() => {
    if (!fullscreen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [fullscreen]);

  useLayoutEffect(() => {
    zoomRef.current = zoom;
    const scroll = scrollRef.current;
    const point = anchor.current;
    const board = scroll?.querySelector('svg');
    anchor.current = null;
    if (!scroll || !point || !board) return;
    const rect = board.getBoundingClientRect();
    scroll.scrollLeft += rect.left + point.fx * rect.width - point.x;
    scroll.scrollTop += rect.top + point.fy * rect.height - point.y;
  }, [zoom, scrollRef]);

  // Roda do mouse: o listener precisa ser não passivo para impedir a rolagem da página.
  // (`cols`/`rows` nas dependências: a área de rolagem só existe depois que o mapa carrega.)
  useEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    const onWheel = (event: WheelEvent) => {
      const board = scroll.querySelector('svg');
      if (!board || event.deltaY === 0) return;
      event.preventDefault();
      const rect = board.getBoundingClientRect();
      anchor.current = {
        fx: (event.clientX - rect.left) / rect.width,
        fy: (event.clientY - rect.top) / rect.height,
        x: event.clientX,
        y: event.clientY,
      };
      // Trackpad (pinça) manda passos pequenos e frequentes; mouse, passos de ~100.
      const factor =
        Math.abs(event.deltaY) < 50
          ? Math.exp(-event.deltaY * 0.01)
          : event.deltaY < 0
            ? STEP
            : 1 / STEP;
      setZoomState((value) => clamp(value * factor));
    };
    scroll.addEventListener('wheel', onWheel, { passive: false });
    return () => scroll.removeEventListener('wheel', onWheel);
  }, [scrollRef, clamp, cols, rows]);

  // Ao abrir um mapa (ou trocar o tamanho da grade), o zoom se ajusta para o mapa ocupar a área
  // disponível; depois disso a pessoa controla o zoom. O ajuste espera a área ter tamanho (o
  // observador dispara assim que o layout acontece), em vez de medir uma área ainda vazia.
  const fittedSize = useRef('');
  useEffect(() => {
    const scroll = scrollRef.current;
    const size = `${cols}x${rows}`;
    if (!scroll || !cols || !rows || fittedSize.current === size) return;
    const tryFit = () => {
      if (fittedSize.current === size || scroll.clientWidth < 80 || scroll.clientHeight < 80) return;
      fittedSize.current = size;
      fit();
    };
    tryFit();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(tryFit);
    observer.observe(scroll);
    return () => observer.disconnect();
  }, [scrollRef, cols, rows, fit]);

  const toggleFullscreen = useCallback(() => {
    if (fullscreenRef.current) exitFullscreen();
    else enterFullscreen();
  }, [enterFullscreen, exitFullscreen]);

  return { zoom, setZoom, fullscreen, toggleFullscreen };
}
