'use client';

import { ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Aproximar e afastar o mapa, com o tanto escrito no meio (clicar nele volta para 100%). */
export function ZoomControls({
  zoom,
  setZoom,
}: {
  zoom: number;
  /** O limite de cada tela já é aplicado por `useBoardViewport`. */
  setZoom: (update: (value: number) => number) => void;
}) {
  const percent = Math.round(zoom * 100);
  return (
    <span role="group" aria-label="Zoom do mapa" className="flex items-center">
      <Button
        size="icon"
        variant="ghost"
        aria-label="Diminuir o zoom"
        title="Diminuir o zoom"
        onClick={() => setZoom((value) => value - 0.2)}
      >
        <ZoomOut className="h-5 w-5" aria-hidden="true" />
      </Button>
      <Button
        size="md"
        variant="ghost"
        className="min-w-20 px-1 tabular-nums"
        aria-label={`Zoom em ${percent}%. Voltar para 100%`}
        title="Voltar para 100%"
        onClick={() => setZoom(() => 1)}
      >
        Zoom {percent}%
      </Button>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Aumentar o zoom"
        title="Aumentar o zoom"
        onClick={() => setZoom((value) => value + 0.2)}
      >
        <ZoomIn className="h-5 w-5" aria-hidden="true" />
      </Button>
    </span>
  );
}
