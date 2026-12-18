/**
 * Perícias da ficha com o bônus já somado, para o painel de rolagem (site e app): escolher uma
 * perícia monta "1d20+bônus" sozinho.
 */
import { CP_STATS, cpStatLabels } from './cyberpunk-red/data';
import { computeCyberpunkDerived, listSkills } from './cyberpunk-red/rules';
import { parseCyberpunkSheet } from './cyberpunk-red/sheet';
import { ABILITIES, abilityLabels, abilityModifier } from './dnd5e/abilities';
import { SKILLS, skillDefinitions } from './dnd5e/skills';
import { computeDnd5eDerived } from './dnd5e/derived';
import { parseDnd5eSheet } from './dnd5e/sheet';
import { computeT20Derived } from './tormenta20/derived';
import { parseT20Sheet } from './tormenta20/sheet';
import { T20_ATTRIBUTES, t20AttributeLabels } from './tormenta20/attributes';
import {
  SDS_ATTRIBUTES,
  SDS_BACKGROUNDS,
  sdsAttributeLabels,
  sdsBackgroundLabels,
} from './som-das-seis/data';
import { parseSdsSheet } from './som-das-seis/sheet';

/**
 * Dado com que o painel de rolagem nasce em cada sistema e o dado das perícias tocadas
 * ("1dX+bônus"). Ordem 2 e Assimilação rolam conjuntos de dados que a própria ficha monta; o
 * painel começa no d6, o dado mais comum deles, em vez de um d20 que esses sistemas não usam.
 */
export function systemDiceDefaults(systemId: string): { expression: string; skillDie: number } {
  switch (systemId) {
    case 'dnd5e':
    case 'tormenta20':
      return { expression: '1d20', skillDie: 20 };
    case 'cyberpunk-red':
      return { expression: '1d10', skillDie: 10 };
    case 'triangle-agency':
      return { expression: '6d4', skillDie: 4 };
    case 'som-das-seis':
    case 'ordem2':
    case 'assimilacao':
      return { expression: '1d6', skillDie: 6 };
    default:
      return { expression: '1d20', skillDie: 20 };
  }
}

export function characterSkillBonuses(
  systemId: string,
  sheet: unknown,
): { label: string; bonus: number; attribute?: string }[] {
  try {
    if (systemId === 'dnd5e') {
      const derived = computeDnd5eDerived(parseDnd5eSheet(sheet));
      return SKILLS.map((skill) => ({
        label: skillDefinitions[skill].label,
        bonus: derived.skills[skill].bonus,
        // Atributo padrão da perícia (o painel troca por outro quando o mestre pede).
        attribute: abilityLabels[skillDefinitions[skill].ability].name,
      }));
    }
    if (systemId === 'tormenta20') {
      const derived = computeT20Derived(parseT20Sheet(sheet));
      // Todas as perícias, inclusive as que exigem treino (Adestramento, Atuação…): antes as não
      // treinadas sumiam do painel de rolagem, e o mestre pode pedir o teste mesmo assim.
      return Object.values(derived.skills).map((value) => ({
        label: value.label,
        bonus: value.total,
        attribute: t20AttributeLabels[value.attribute].name,
      }));
    }
    if (systemId === 'cyberpunk-red')
      return listSkills(parseCyberpunkSheet(sheet)).map((value) => ({
        label: value.label,
        bonus: value.total,
        attribute: cpStatLabels[value.stat].name,
      }));
    if (systemId === 'som-das-seis') {
      // Antecedentes: 1d6 + pontos contra o alvo (7 por padrão).
      const parsed = parseSdsSheet(sheet);
      return SDS_BACKGROUNDS.map((key) => ({
        label: sdsBackgroundLabels[key],
        bonus: parsed.backgrounds[key],
      }));
    }
  } catch {
    return [];
  }
  return [];
}

/**
 * Atributos da ficha com o modificador que entra na rolagem (D&D: modificador do valor;
 * Tormenta20: o próprio atributo), para o painel de rolagem montar "1d20+mod".
 */
export function characterAttributeBonuses(
  systemId: string,
  sheet: unknown,
): { label: string; bonus: number }[] {
  try {
    if (systemId === 'dnd5e') {
      const parsed = parseDnd5eSheet(sheet);
      return ABILITIES.map((ability) => ({
        label: abilityLabels[ability].name,
        bonus: abilityModifier(parsed.abilities[ability]),
      }));
    }
    if (systemId === 'tormenta20') {
      const derived = computeT20Derived(parseT20Sheet(sheet));
      return T20_ATTRIBUTES.map((attribute) => ({
        label: t20AttributeLabels[attribute].name,
        bonus: derived.attributes[attribute],
      }));
    }
    if (systemId === 'cyberpunk-red') {
      const { stats } = computeCyberpunkDerived(parseCyberpunkSheet(sheet));
      return CP_STATS.map((key) => ({ label: cpStatLabels[key].name, bonus: stats[key] }));
    }
    if (systemId === 'som-das-seis') {
      const parsed = parseSdsSheet(sheet);
      return SDS_ATTRIBUTES.map((key) => ({
        label: sdsAttributeLabels[key],
        bonus: parsed.attributes[key],
      }));
    }
  } catch {
    return [];
  }
  return [];
}
