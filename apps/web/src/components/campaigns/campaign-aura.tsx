import { findCampaignAura } from '@codexveil/ui';
import type { CSSProperties } from 'react';
import './campaign-aura.css';

/** Efeito animado por cima da capa e atrás do texto; nada quando a campanha não tem aura. */
export function CampaignAura({ aura }: { aura: string | null }) {
  const chosen = findCampaignAura(aura);
  if (!chosen) return null;
  return (
    <span
      aria-hidden="true"
      className={`campaign-aura aura-${chosen.id}`}
      style={{ '--aura-a': chosen.colors[0], '--aura-b': chosen.colors[1] } as CSSProperties}
    >
      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
        <i key={n} style={{ '--n': n } as CSSProperties} />
      ))}
    </span>
  );
}
