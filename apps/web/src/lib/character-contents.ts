import type { CharacterAbility, CharacterItem } from '@codexveil/database';
import {
  computeT20Derived,
  parseT20Sheet,
  readT20Gadget,
  t20AbilityCost,
  t20ArmorProficiencies,
  t20Carry,
  t20ConjuredMonster,
  t20DefenseFromItems,
  t20GadgetLimit,
  t20GadgetSummary,
  type T20Sheet,
} from '@codexveil/rpg-systems/tormenta20';

/**
 * O que a tela lê além da ficha gravada (itens, habilidades, magias e os números já calculados),
 * no formato que a API e o Tomo recebem. As três leem a mesma linha do banco.
 */

/** Habilidades e magias separadas, como nas abas da ficha. */
export function splitAbilities(entries: readonly CharacterAbility[]) {
  return {
    abilities: entries.filter((entry) => entry.kind !== 'spell'),
    spells: entries.filter((entry) => entry.kind === 'spell'),
  };
}

/** Ficha com a armadura vestida agora e os números dela: a mesma conta da tela. */
export function t20Numbers(
  parsed: T20Sheet,
  items: readonly CharacterItem[],
  conditions: readonly string[],
) {
  const gear = t20DefenseFromItems(items);
  const sheet = gear ? { ...parsed, defense: { ...gear, other: parsed.defense.other } } : parsed;
  return { sheet, derived: computeT20Derived(sheet, conditions) };
}

/**
 * Tormenta20: os números que a tela mostra (Defesa, perícias com a origem de cada bônus…). Os bônus de
 * situação ficam de fora: cada jogador os liga só no próprio aparelho.
 */
export function calculatedNumbers(
  systemId: string,
  sheet: unknown,
  items: readonly CharacterItem[],
  conditions: readonly string[],
  entries: readonly CharacterAbility[] = [],
) {
  if (systemId !== 'tormenta20') return null;
  try {
    const parsed = parseT20Sheet(sheet);
    const { sheet: worn, derived } = t20Numbers(parsed, items, conditions);
    const gadgets = entries.flatMap((entry) => {
      const gadget = readT20Gadget(entry.data);
      return gadget ? [{ entry, gadget }] : [];
    });
    const monster = t20ConjuredMonster(
      entries.flatMap((entry) => [entry.name, readT20Gadget(entry.data)?.spell]),
      derived,
    );
    return {
      level: derived.level,
      attributes: derived.attributes,
      defense: derived.defense,
      defenseParts: derived.defenseParts,
      armorProficiencies: t20ArmorProficiencies(parsed),
      ...(monster
        ? { conjuredMonster: { defense: monster.defense, reflexes: monster.reflexes } }
        : {}),
      ...(gadgets.length
        ? {
            gadgets: {
              count: gadgets.length,
              ...t20GadgetLimit(parsed),
              list: gadgets.map(({ entry, gadget }) => ({
                id: entry.id,
                name: entry.name,
                spell: gadget.spell,
                ...t20GadgetSummary(gadget, null, worn, derived),
              })),
            },
          }
        : {}),
      initiative: derived.initiative,
      speed: derived.speed,
      spellDc: derived.spellDc,
      manaLimit: derived.manaLimit,
      carryCapacity: t20Carry(items, derived.carryCapacity).capacity,
      skills: Object.values(derived.skills),
    };
  } catch {
    return null;
  }
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text);

/**
 * Ficha em JSON para o Tomo. Só os textos longos (história, anotações) são cortados: cortar o JSON
 * inteiro pelo fim deixava atributos e perícias de fora quando a história era grande.
 */
export function sheetForTomo(sheet: unknown, maxText = 500): string {
  return JSON.stringify(sheet, (_key, value: unknown) =>
    typeof value === 'string' ? clip(value, maxText) : value,
  );
}

const signed = (value: number) => (value < 0 ? `${value}` : `+${value}`);

/** Itens, habilidades, magias e números em linhas curtas para o Tomo. */
export function contentsForTomo(
  systemId: string,
  sheet: unknown,
  items: readonly CharacterItem[],
  entries: readonly CharacterAbility[],
  conditions: readonly string[],
): string[] {
  const { abilities, spells } = splitAbilities(entries);
  const describe = (entry: CharacterAbility) => {
    const cost = systemId === 'tormenta20' ? t20AbilityCost(entry) : 0;
    const gadget = readT20Gadget(entry.data);
    const details = [
      entry.source,
      cost ? `${cost} PM` : '',
      gadget
        ? `engenhoca que imita ${gadget.spell}, usada ${gadget.uses}${gadget.limit === null ? ' hoje, sem limite' : ` de ${gadget.limit} hoje`}`
        : '',
    ]
      .filter(Boolean)
      .join(', ');
    return `${entry.name}${details ? ` (${details})` : ''}${entry.description ? `: ${clip(entry.description, 160)}` : ''}`;
  };
  const lines: string[] = [];
  const numbers = calculatedNumbers(systemId, sheet, items, conditions, entries);
  if (numbers) {
    const skills = numbers.skills
      .filter((skill) => skill.usable)
      .map(
        (skill) =>
          `${skill.label} ${signed(skill.total)} (${skill.parts.map((part) => `${part.label} ${signed(part.value)}`).join(', ')})`,
      );
    if (numbers.gadgets) {
      const { count, limit, parts, list } = numbers.gadgets;
      lines.push(
        `Engenhocas: ${count} de ${limit} (limite: ${parts.join(', ')}). ${list
          .filter((gadget) => gadget.known)
          .map(
            (gadget) =>
              `${gadget.name}: ${[...gadget.highlights, ...gadget.rows]
                .map((fact) => `${fact.label} ${fact.value}`)
                .join(
                  '; ',
                )}${gadget.orders.length ? `; ordens: ${gadget.orders.map((order) => `${order.name} (${order.cost}): ${order.text}`).join('; ')}` : ''}`,
          )
          .join(' | ')}`,
      );
    }
    lines.push(
      ...(numbers.conjuredMonster
        ? [
            `Monstro do Conjurar Monstro: Defesa ${numbers.conjuredMonster.defense} e Reflexos ${signed(numbers.conjuredMonster.reflexes)}, sempre iguais aos do personagem.`,
          ]
        : []),
      `Números como estão na tela: Defesa ${numbers.defense} (${numbers.defenseParts.join(', ')}); perícias: ${skills.join('; ')}.`,
    );
  }
  if (items.length)
    lines.push(
      `Itens: ${items.map((item) => `${item.quantity}x ${item.name}${item.isEquipped ? ' (equipado)' : ''}${item.notes ? ` [${clip(item.notes, 120)}]` : ''}`).join('; ')}.`,
    );
  if (abilities.length) lines.push(`Habilidades e poderes: ${abilities.map(describe).join(' | ')}`);
  if (spells.length) lines.push(`Magias: ${spells.map(describe).join(' | ')}`);
  return lines;
}
