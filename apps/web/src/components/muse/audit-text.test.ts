import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { auditText, knowsAuditAction } from './audit-text';

const folder = fileURLToPath(new URL('../../lib/api/', import.meta.url));
const source = readdirSync(folder)
  .filter((name) => name.endsWith('.ts') && !name.includes('.test.'))
  .map((name) => readFileSync(`${folder}/${name}`, 'utf8'))
  .join('\n');
const actions = [...source.matchAll(/action: '([a-z_]+(?:\.[a-z_]+)+)'/g)].map(
  (match) => match[1]!,
);

describe('registro do Muse em frases', () => {
  it('toda ação que a API registra tem a sua frase', () => {
    expect(actions.length).toBeGreaterThan(50);
    const dynamic = ['comecar', 'proximo', 'anterior', 'encerrar']
      .map((step) => `combate.${step}`)
      .concat(['npc.liberar', 'npc.ocultar', 'revelacao.revelar', 'revelacao.ocultar']);
    expect(
      [...new Set([...actions, ...dynamic])].filter((action) => !knowsAuditAction(action)),
    ).toEqual([]);
  });

  it('ação desconhecida não mostra o código técnico', () => {
    expect(auditText('coisa.nova')).toBe('Fez uma mudança na sua conta');
  });
});
