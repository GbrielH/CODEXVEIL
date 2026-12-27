'use client';

import type { DiceRoll } from '@codexveil/database';
import { naturalCheck } from '@codexveil/domain';
import { useEffect, useRef, useState } from 'react';
import { canPlayEphemeral } from '@/components/effects/ephemeral';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useRealtimeRefresh } from '@/lib/use-realtime';
import { playAuraBurst } from './aura-media';
import { useCampaignColors } from './campaign-colors';
import { CritBanner } from './crit-banner';
import { loadCharacterLook } from './dice-look';

/** Mais ou menos quando os dados 3D dos outros param (o efeito sai junto com o resultado). */
const LANDING_DELAY_MS = 1_400;
/** Tempo da faixa "Crítico!" na tela. */
const BANNER_MS = 3_000;

/**
 * Efeitos de crítico e falha crítica (os da aura de quem rolou ou a faixa padrão) em qualquer página da campanha. Nas páginas com a
 * caixinha de dados quem dispara é ela (com a animação dos dados); nas demais (Anotações,
 * Biblioteca, Quadros…) este ouvinte dispara o efeito. Só na aba em foco:
 * nas abas em segundo plano o efeito é descartado (não espera a pessoa voltar).
 */
export function CampaignRollEffects({ campaignId }: { campaignId: string }) {
  const colors = useCampaignColors();
  const seen = useRef<Set<string> | null>(null);
  const [banner, setBanner] = useState<{ id: string; kind: 'critical' | 'fumble' } | null>(null);

  useEffect(() => {
    if (!banner) return;
    const timer = window.setTimeout(() => setBanner(null), BANNER_MS);
    return () => window.clearTimeout(timer);
  }, [banner]);

  // Rolagens que já existiam ao abrir a página não disparam nada.
  useEffect(() => {
    let active = true;
    void getSupabaseBrowserClient()
      .from('dice_rolls')
      .select('id')
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: false })
      .limit(10)
      .then(({ data }) => {
        if (active) seen.current = new Set((data ?? []).map((row) => row.id));
      });
    return () => {
      active = false;
    };
  }, [campaignId]);

  useRealtimeRefresh(
    `efeitos-rolagem:${campaignId}`,
    [{ table: 'dice_rolls', filter: `campaign_id=eq.${campaignId}` }],
    () => {
      const known = seen.current;
      if (!known) return;
      void getSupabaseBrowserClient()
        .from('dice_rolls')
        .select('id, user_id, character_id, dice, label')
        .eq('campaign_id', campaignId)
        .order('created_at', { ascending: false })
        .limit(5)
        .then(async ({ data }) => {
          for (const row of (data ?? []).reverse()) {
            if (known.has(row.id)) continue;
            known.add(row.id);
            // Com a caixinha na página, o efeito já sai por ela.
            // Com a caixinha ou a mesa grande na página, o efeito já sai por elas (senão sairia duas vezes).
            const page = document.documentElement.dataset;
            if (page.diceTray === 'on' || page.diceTable === 'on') continue;
            const natural = naturalCheck(
              { dice: row.dice as unknown as DiceRoll['dice'], label: row.label },
              colors?.systemId,
            );
            if (!natural) continue;
            if (!canPlayEphemeral()) continue;
            const look =
              (row.character_id ? await loadCharacterLook(row.character_id) : null) ??
              colors?.lookOfCharacter(row.character_id) ??
              colors?.lookOfUser(row.user_id) ??
              null;
            const aura = look?.aura;
            window.setTimeout(() => {
              if (aura) void playAuraBurst(aura, natural.kind, row.user_id);
              else setBanner({ id: row.id, kind: natural.kind });
            }, LANDING_DELAY_MS);
          }
        });
    },
  );

  return banner ? <CritBanner key={banner.id} kind={banner.kind} /> : null;
}
