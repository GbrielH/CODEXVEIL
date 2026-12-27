import type { ApiKeySummary } from '@codexveil/database';

export interface MuseKeyStatus {
  label: 'Ativa' | 'Expirada' | 'Revogada';
  tone: 'success' | 'neutral' | 'danger';
}

/** Situação de uma chave do Muse, com os mesmos nomes do site. */
export function museKeyStatus(
  key: Pick<ApiKeySummary, 'revokedAt' | 'expiresAt'>,
  now = new Date(),
): MuseKeyStatus {
  if (key.revokedAt) return { label: 'Revogada', tone: 'danger' };
  if (key.expiresAt && new Date(key.expiresAt) <= now)
    return { label: 'Expirada', tone: 'neutral' };
  return { label: 'Ativa', tone: 'success' };
}
