import Storage from '@/lib/storage';
import { createContext, useContext, useEffect, useState } from 'react';
import type { TextStyle, ViewStyle } from 'react-native';
import { getSupabase } from '@/lib/supabase';
import { fonts } from '@/lib/theme';

/**
 * Tema visual por sistema nas telas da campanha (o equivalente do `.cp-theme` do site). Hoje só o
 * Cyberpunk RED tem um: fundo quase preto, bordas ciano e títulos em letra de terminal, no lugar
 * das serifadas de fantasia. Arte e cores próprias do Codexveil.
 */
export type SystemTheme = 'cyberpunk' | null;

export const SystemThemeContext = createContext<SystemTheme>(null);
export const useSystemTheme = () => useContext(SystemThemeContext);

export const cyberpunkSurface = {
  canvas: '#08070C',
  card: '#110F18',
  line: 'rgba(33, 230, 230, 0.28)',
  cyan: '#7DF3F0',
  red: '#FF5C78',
} as const;

/** Tema do sistema da campanha. */
export const themeForSystem = (systemId: string | null | undefined): SystemTheme =>
  systemId === 'cyberpunk-red' ? 'cyberpunk' : null;

/** Ajustes de texto por variante no tema Cyberpunk (títulos sem serifa, caixa alta). */
export const cyberpunkText: Partial<Record<string, TextStyle>> = {
  display: { fontFamily: fonts.sansSemiBold, letterSpacing: 1.2, textTransform: 'uppercase' },
  title: { fontFamily: fonts.sansSemiBold, letterSpacing: 1, textTransform: 'uppercase' },
  heading: { fontFamily: fonts.sansSemiBold, letterSpacing: 0.6, color: cyberpunkSurface.cyan },
  eyebrow: { fontFamily: fonts.sansSemiBold, color: cyberpunkSurface.cyan },
  number: { fontFamily: fonts.sansSemiBold, color: cyberpunkSurface.cyan },
  // Texto corrido em tons frios (os mesmos do `.cp-theme` do site), sem a serifada de fantasia.
  body: { color: '#EEF6F8' },
  serif: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 24, color: '#EEF6F8' },
  muted: { color: '#93A8B3' },
  small: { color: '#C3D3DA' },
};
export const cyberpunkCard: ViewStyle = {
  backgroundColor: cyberpunkSurface.card,
  borderColor: cyberpunkSurface.line,
};

// O sistema de cada campanha já vista, para as telas internas não piscarem sem tema. Fica em
// memória e no aparelho: as listas de campanhas gravam ao carregar, e a leitura é síncrona, então
// a tela já nasce com o tema certo (antes piscava em fantasia até o banco responder).
const known = new Map<string, string>();
const storageKey = (campaignId: string) => `codexveil:campaign-system:${campaignId}`;
function knownSystem(campaignId: string): string | undefined {
  const cached = known.get(campaignId);
  if (cached) return cached;
  try {
    const stored = Storage.getItemSync(storageKey(campaignId));
    if (stored) {
      known.set(campaignId, stored);
      return stored;
    }
  } catch {
    // Sem o armazenamento do aparelho, vale o banco.
  }
  return undefined;
}
export const rememberCampaignSystem = (campaignId: string, systemId: string) => {
  if (known.get(campaignId) === systemId) return;
  known.set(campaignId, systemId);
  void Storage.setItem(storageKey(campaignId), systemId).catch(() => undefined);
};

/** Tema da campanha: usa o que já se sabe e, se faltar, pergunta ao banco uma vez. */
export function useCampaignSystem(campaignId: string | undefined): string | undefined {
  const [systemId, setSystemId] = useState(() =>
    campaignId ? knownSystem(campaignId) : undefined,
  );
  useEffect(() => {
    if (!campaignId || knownSystem(campaignId)) return;
    let alive = true;
    void getSupabase()
      .from('campaigns')
      .select('system_id')
      .eq('id', campaignId)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        rememberCampaignSystem(campaignId, data.system_id);
        if (alive) setSystemId(data.system_id);
      });
    return () => {
      alive = false;
    };
  }, [campaignId]);
  return campaignId ? (knownSystem(campaignId) ?? systemId) : undefined;
}

/** Tema da campanha, pelo sistema dela. */
export function useCampaignTheme(campaignId: string | undefined): SystemTheme {
  return themeForSystem(useCampaignSystem(campaignId) ?? null);
}
