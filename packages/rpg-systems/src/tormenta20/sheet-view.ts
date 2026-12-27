/**
 * O que a ficha do Tormenta20 mostra a partir do que está gravado: nome dos livros, poderes
 * repetidos juntos, itens que são protótipo e as engenhocas do inventor. Nada aqui altera a ficha.
 */
import { plainT20 } from './content';
import type { T20Sheet } from './sheet';
import type { T20Skill } from './skills';

const BOOK_NAMES: Record<string, string> = {
  't20-jda': 'Tormenta20: Edição Jogo do Ano',
  't20-ameacas': 'Ameaças de Arton',
};

/** Nome do livro no lugar do código gravado na ficha ("t20-jda"). */
export function t20BookName(
  key: string,
  sources: readonly { book: { id: string; name: string } }[] = [],
): string {
  return sources.find((source) => source.book.id === key)?.book.name ?? BOOK_NAMES[key] ?? key;
}

export interface T20AbilityGroup<T> {
  /** O registro que aparece na lista: o de texto mais completo. */
  main: T;
  /** Todos os registros com esse nome, na ordem da ficha. */
  entries: T[];
}

/** Junta registros com o mesmo nome (o poder escolhido no nível e o cadastrado à mão). */
export function groupT20Abilities<T extends { name: string; description?: string | null }>(
  abilities: readonly T[],
): T20AbilityGroup<T>[] {
  const groups = new Map<string, T20AbilityGroup<T>>();
  for (const ability of abilities) {
    const key = plainT20(ability.name);
    const group = groups.get(key);
    if (!group) groups.set(key, { main: ability, entries: [ability] });
    else {
      group.entries.push(ability);
      if ((ability.description ?? '').length > (group.main.description ?? '').length)
        group.main = ability;
    }
  }
  return [...groups.values()];
}

/** Item criado pelo inventor: a escolha do Protótipo grava "Protótipo" nas observações. */
export function isT20Prototype(item: { name: string; notes?: string | null }): boolean {
  return /prot[oó]tipo/i.test(`${item.name} ${item.notes ?? ''}`);
}

/** "Manopla superior (Canalizador)" → "Manopla": a arma do livro que recebeu a melhoria. */
export function t20BaseItemName(name: string): string {
  return name.replace(/\s+superior\b.*$/i, '').trim();
}

export interface T20Gadget {
  /** Magia que a engenhoca imita. */
  spell: string;
  /** PM gastos a cada uso. */
  cost: number;
  /** Usos já feitos hoje e o limite combinado (`null` = sem limite). */
  uses: number;
  limit: number | null;
}

/** Engenhoca gravada como habilidade da ficha (`data.gadget`); `null` para as outras. */
export function readT20Gadget(data: unknown): T20Gadget | null {
  const gadget = (data as { gadget?: Partial<T20Gadget> } | null | undefined)?.gadget;
  if (!gadget || typeof gadget !== 'object') return null;
  const whole = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  return {
    spell: typeof gadget.spell === 'string' ? gadget.spell : '',
    cost: whole(gadget.cost),
    uses: whole(gadget.uses),
    limit: typeof gadget.limit === 'number' ? whole(gadget.limit) : null,
  };
}

export interface T20SkillEdits {
  attributes: T20Sheet['attributes'];
  trained: readonly T20Skill[];
  bonuses: Record<string, number>;
  crafts: readonly string[];
}

/**
 * Junta à ficha atual só o que foi mudado no editor de atributos e perícias. O editor pode ficar
 * aberto enquanto outra parte da ficha grava (subir de nível, por exemplo), e isso não se perde.
 */
export function applyT20SkillEdits(
  current: T20Sheet,
  opened: T20Sheet,
  edits: T20SkillEdits,
): T20Sheet {
  const attributes = { ...current.attributes };
  for (const key of Object.keys(attributes) as (keyof typeof attributes)[])
    if (edits.attributes[key] !== opened.attributes[key]) attributes[key] = edits.attributes[key];
  const removed = opened.skills.trained.filter((skill) => !edits.trained.includes(skill));
  const added = edits.trained.filter((skill) => !opened.skills.trained.includes(skill));
  const bonuses: Record<string, number> = { ...current.skills.bonuses };
  for (const [skill, value] of Object.entries(edits.bonuses))
    if (value !== (opened.skills.bonuses[skill] ?? 0)) bonuses[skill] = value;
  return {
    ...current,
    attributes,
    skills: {
      ...current.skills,
      trained: [
        ...new Set([
          ...current.skills.trained.filter((skill) => !removed.includes(skill)),
          ...added,
        ]),
      ],
      // Bônus zerado sai da ficha.
      bonuses: Object.fromEntries(Object.entries(bonuses).filter(([, value]) => value !== 0)),
      crafts:
        edits.crafts.join() === opened.skills.crafts.join()
          ? current.skills.crafts
          : [...edits.crafts],
    },
  };
}
