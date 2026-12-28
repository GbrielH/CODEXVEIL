/**
 * Atributo que entra na Defesa do Tormenta20. Normalmente é a Destreza; o Couraceiro (Inventor)
 * pode usar Inteligência quando veste armadura, e a Autoconfiança (Nobre) pode usar Carisma. Com
 * armadura pesada nenhum atributo soma, também para esses dois; só a Blindagem (Inventor) e a
 * Armadura Brilhante (Nobre) dizem que a Inteligência ou o Carisma entra mesmo assim.
 */
import { t20AttributeLabels, type T20Attribute } from './attributes';
import { plainT20 } from './content';
import type { T20Sheet } from './sheet';

export interface T20DefenseAttribute {
  /** `null`: armadura pesada, nenhum atributo entra. */
  attribute: T20Attribute | null;
  value: number;
  /** A parcela como a ficha mostra ("Inteligência +5 (Couraceiro, no lugar da Destreza)"). */
  label: string;
}

const signed = (value: number) => (value < 0 ? `${value}` : `+${value}`);
const named = (attribute: T20Attribute, value: number) =>
  `${t20AttributeLabels[attribute].name} ${signed(value)}`;

export const hasT20Power = (sheet: T20Sheet, name: string) =>
  sheet.powers.some((power) => plainT20(power.name.replace(/\s*\(.*\)$/, '')) === name);

export const t20ClassLevel = (sheet: T20Sheet, name: string) =>
  sheet.identity.classes
    .filter((entry) => plainT20(entry.name) === name)
    .reduce((sum, entry) => sum + entry.level, 0);

export function t20DefenseAttribute(
  sheet: T20Sheet,
  attributes: Record<T20Attribute, number> = sheet.attributes,
): T20DefenseAttribute {
  const heavy = !sheet.defense.useDexterity;
  const wearsArmor = sheet.defense.armor > 0;
  const swaps: { attribute: T20Attribute; source: string; active: boolean; inactive: string }[] =
    [];
  if (hasT20Power(sheet, 'couraceiro'))
    swaps.push({
      attribute: 'int',
      source: 'Couraceiro',
      active: wearsArmor,
      inactive: 'o Couraceiro só vale vestindo armadura',
    });
  if (t20ClassLevel(sheet, 'nobre') > 0)
    swaps.push({ attribute: 'car', source: 'Autoconfiança', active: true, inactive: '' });

  // Com armadura pesada só entram os poderes que dizem isso, e a Destreza nunca soma junto.
  const heavySwaps = [
    { power: 'blindagem', attribute: 'int', source: 'Blindagem' },
    { power: 'armadura brilhante', attribute: 'car', source: 'Armadura Brilhante' },
  ] as const;
  if (heavy) {
    const [best] = heavySwaps
      .filter((swap) => hasT20Power(sheet, swap.power) && attributes[swap.attribute] > 0)
      .sort((a, b) => attributes[b.attribute] - attributes[a.attribute]);
    if (best)
      return {
        attribute: best.attribute,
        value: attributes[best.attribute],
        label: `${named(best.attribute, attributes[best.attribute])} (${best.source}, com armadura pesada; a Destreza não soma)`,
      };
    return {
      attribute: null,
      value: 0,
      label: swaps.length
        ? `Destreza: não soma (armadura pesada; ${swaps.map((swap) => swap.source).join(' e ')} também não vale com ela)`
        : 'Destreza: não soma (armadura pesada)',
    };
  }

  // "Pode usar": vale o maior, e o empate fica com a Destreza. A Insolência (Bucaneiro) já soma o
  // Carisma, e o mesmo atributo não entra duas vezes: ela sai da conta quando o Carisma é o escolhido.
  const insolence = t20ClassLevel(sheet, 'bucaneiro') > 0 ? Math.max(0, attributes.car) : 0;
  let best: { attribute: T20Attribute; value: number; source: string | null } = {
    attribute: 'des',
    value: attributes.des,
    source: null,
  };
  const worth = (entry: { attribute: T20Attribute; value: number }) =>
    entry.value - (entry.attribute === 'car' ? insolence : 0);
  for (const swap of swaps)
    if (swap.active) {
      const option = { ...swap, value: attributes[swap.attribute] };
      if (worth(option) > worth(best)) best = option;
    }
  if (best.source)
    return {
      attribute: best.attribute,
      value: best.value,
      label: `${named(best.attribute, best.value)} (${best.source}, no lugar da Destreza)`,
    };
  const why = swaps.map((swap) =>
    swap.active
      ? `a ${t20AttributeLabels[swap.attribute].name} (${swap.source}) não daria mais`
      : swap.inactive,
  );
  return {
    attribute: 'des',
    value: attributes.des,
    label: `${named('des', attributes.des)}${why.length ? ` (${why.join('; ')})` : ''}`,
  };
}

/** Proficiências de armadura da ficha mais as que os poderes dão (Couraceiro: pesadas e escudos). */
export function t20ArmorProficiencies(sheet: T20Sheet): T20Sheet['proficiencies']['armors'] {
  const extra = hasT20Power(sheet, 'couraceiro') ? (['pesadas', 'escudos'] as const) : [];
  return [...new Set([...sheet.proficiencies.armors, ...extra])];
}

/**
 * Criatura da magia Conjurar Monstro: a Defesa e os Reflexos dela são os do conjurador, então saem
 * da ficha na hora e nunca ficam gravados. `null` para as outras habilidades.
 */
export function t20ConjuredMonster(
  names: readonly (string | null | undefined)[],
  derived: { defense: number; skills: { reflexos: { total: number } } },
): { defense: number; reflexes: number; label: string } | null {
  if (!names.some((name) => name && plainT20(name).startsWith('conjurar monstro'))) return null;
  const reflexes = derived.skills.reflexos.total;
  return {
    defense: derived.defense,
    reflexes,
    label: `Monstro agora: Defesa ${derived.defense} e Reflexos ${signed(reflexes)}, iguais aos seus.`,
  };
}
