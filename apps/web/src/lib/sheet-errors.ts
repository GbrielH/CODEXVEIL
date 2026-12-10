import { ZodError } from 'zod';

/** Nomes legíveis dos campos que mais aparecem nos erros de ficha. */
const FIELD_LABELS: Record<string, string> = {
  relationships: 'Relacionamento',
  name: 'nome',
  description: 'descrição',
  identity: 'Identidade',
  attributes: 'Atributos',
  skills: 'Perícias',
  equipment: 'Equipamento',
  items: 'item',
  anomaly: 'Anomalia',
  reality: 'Realidade',
  competency: 'Competência',
  relations: 'Relação',
};

/**
 * Mensagem de ficha inválida que diz onde está o problema ("Relacionamento 2: nome"), em vez de só
 * "dados inválidos". Erros que não são de validação ficam com a mensagem genérica.
 */
export function sheetErrorMessage(cause: unknown, fallback: string): string {
  if (!(cause instanceof ZodError) || cause.issues.length === 0) return fallback;
  const issue = cause.issues[0]!;
  const parts: string[] = [];
  for (const segment of issue.path) {
    if (typeof segment === 'number') {
      if (parts.length) parts[parts.length - 1] = `${parts[parts.length - 1]} ${segment + 1}`;
      continue;
    }
    const key = String(segment);
    parts.push(FIELD_LABELS[key] ?? key);
  }
  const where = parts.length ? parts.join(': ') : 'ficha';
  const blank = issue.code === 'too_small' ? ' está vazio ou abaixo do mínimo' : ' está inválido';
  return `${fallback.replace(/\.$/, '')}. Confira ${where}${blank}.`;
}

/** Relacionamentos sem nome são linhas em branco do formulário: não entram na ficha. */
export function dropBlankRelationships<T extends { relationships?: unknown }>(sheet: T): T {
  if (!sheet || !Array.isArray(sheet.relationships)) return sheet;
  return {
    ...sheet,
    relationships: sheet.relationships.filter(
      (entry: unknown) =>
        entry &&
        typeof entry === 'object' &&
        typeof (entry as { name?: unknown }).name === 'string' &&
        (entry as { name: string }).name.trim() !== '',
    ),
  };
}
