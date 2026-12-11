import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { Alert, Linking } from 'react-native';
import { siteUrl } from '@/lib/supabase';

interface LatestApk {
  runtimeVersion: string;
  apkUrl?: string;
}

function parseLatest(value: unknown): LatestApk | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as Record<string, unknown>;
  if (typeof data.runtimeVersion !== 'string' || !data.runtimeVersion) return null;
  return {
    runtimeVersion: data.runtimeVersion,
    apkUrl: typeof data.apkUrl === 'string' ? data.apkUrl : undefined,
  };
}

/**
 * Avisa quem está com um APK antigo. As atualizações automáticas só chegam a APKs com o mesmo
 * código nativo (runtime por fingerprint); um APK de antes de uma mudança nativa para de receber
 * novidades sem avisar. O site publica em `/app/versao.json` o runtime do APK atual: se o deste
 * aparelho for outro, o app pede para baixar o APK novo.
 */
export function ApkCheck() {
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled || !Updates.runtimeVersion) return;
    let active = true;
    fetch(`${siteUrl}/app/versao.json`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((value: unknown) => {
        const latest = parseLatest(value);
        if (!active || !latest || latest.runtimeVersion === Updates.runtimeVersion) return;
        const url = latest.apkUrl;
        Alert.alert(
          'Baixe o app novo',
          'Este APK é de uma versão antiga e não recebe mais as atualizações automáticas. Instale o APK novo para jogar com a mesa.',
          url
            ? [
                { text: 'Depois', style: 'cancel' },
                { text: 'Baixar', onPress: () => void Linking.openURL(url) },
              ]
            : [{ text: 'Entendi' }],
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  return null;
}
