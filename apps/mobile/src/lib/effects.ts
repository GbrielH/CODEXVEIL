import { getProfile } from '@codexveil/database';
import { effectsLevelFor, type EffectsLevel } from '@codexveil/domain';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, useWindowDimensions } from 'react-native';
import { useSession } from './session';
import { getSupabase } from './supabase';

/**
 * Preferência de efeitos do perfil (a mesma do site: Automático, Todos, Leves, Desligados),
 * guardada em memória para todas as telas do app. Lida do perfil uma vez por conta e atualizada
 * quando a pessoa salva o Perfil.
 */
let preference: string | undefined;
let loadedFor: string | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

/** Guarda a escolha recém-salva no Perfil (as telas abertas mudam na hora). */
export function setMotionPreference(value: string) {
  preference = value;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Nível de efeitos do app: Desligados (ou "reduzir movimento" do Android) → `off`; Leves → `light`;
 * Todos → `full`; Automático → leves no celular e todos no tablet.
 */
export function useEffectsLevel(): EffectsLevel {
  const { userId } = useSession();
  const current = useSyncExternalStore(subscribe, () => preference);
  const { width } = useWindowDimensions();
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduced(value);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!userId || loadedFor === userId) return;
    loadedFor = userId;
    getProfile(getSupabase(), userId)
      .then((profile) => {
        if (profile) setMotionPreference(profile.preferences.motion);
      })
      .catch(() => {
        // Sem conexão: fica no Automático até a próxima abertura.
        loadedFor = null;
      });
  }, [userId]);

  return effectsLevelFor(current, reduced, width);
}
