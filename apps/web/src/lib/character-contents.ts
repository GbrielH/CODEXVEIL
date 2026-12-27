import type { CharacterAbility, CharacterItem } from '@codexveil/database';
import {
  computeT20Derived,
  parseT20Sheet,
  readT20Gadget,
  t20AbilityCost,
  t20Carry,
  t20DefenseFromItems,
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

/**
 * Tormenta20: os números que a tela mostra (Defesa, perícias com a origem de cada bônus…). Os bônus de
 * situação ficam de fora: cada jogador os liga só no próprio aparelho.
 */
export function calculatedNumbers(
  systemId: string,
  sheet: unknown,
  items: readonly CharacterItem[],
  conditions: readonly string[],
) {
  if (systemId !== 'tormenta20') return null;
  try {
    const parsed = parseT20Sheet(sheet);
    const gear = t20DefenseFromItems(items);
    const derived = computeT20Derived(
      gear ? { ...parsed, defense: { ...gear, other: parsed.defense.other } } : parsed,
      conditions,
    );
    return {
      level: derived.level,
      attributes: derived.attributes,
      defense: derived.defense,
      defenseParts: derived.defenseParts,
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
  const numbers = calculatedNumbers(systemId, sheet, items, conditions);
  if (numbers) {
    const skills = numbers.skills
      .filter((skill) => skill.usable)
      .map(
        (skill) =>
          `${skill.label} ${signed(skill.total)} (${skill.parts.map((part) => `${part.label} ${signed(part.value)}`).join(', ')})`,
      );
    lines.push(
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
