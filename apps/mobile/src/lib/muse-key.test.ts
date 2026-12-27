import { expect, it } from 'vitest';
import { museKeyStatus } from './muse-key';

const now = new Date('2026-12-26T12:00:00Z');
const status = (revokedAt: string | null, expiresAt: string | null) =>
  museKeyStatus({ revokedAt, expiresAt }, now).label;

it('situação da chave do Muse', () => {
  expect(status(null, null)).toBe('Ativa');
  expect(status(null, '2027-01-01T00:00:00Z')).toBe('Ativa');
  expect(status(null, '2026-12-26T12:00:00Z')).toBe('Expirada');
  expect(status('2026-12-01T00:00:00Z', '2026-12-10T00:00:00Z')).toBe('Revogada');
});
