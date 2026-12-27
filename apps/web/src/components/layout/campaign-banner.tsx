'use client';

import { useSelectedLayoutSegment } from 'next/navigation';
import type { ReactNode } from 'react';

/**
 * Moldura do topo da campanha. Na Visão geral o banner aparece inteiro; nas outras abas vira uma
 * faixa baixa, para o conteúdo começar logo. Os filhos reagem com `group-data-[compact=true]/banner:`.
 */
export function CampaignBanner({ children }: { children: ReactNode }) {
  const compact = useSelectedLayoutSegment() !== null;
  return (
    <header
      data-compact={compact}
      className="group/banner relative isolate grid overflow-hidden rounded-xl border border-line shadow-[0_24px_60px_-34px_rgb(107_59_198/0.9)]"
    >
      {children}
    </header>
  );
}
