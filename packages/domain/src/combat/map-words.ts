import { MAP_CONDITIONS, type MapConditionKey } from './map-conditions';

/** Sistemas de fantasia: neles o mapa fala de magia e masmorra; nos outros, em palavras neutras. */
const FANTASY = new Set(['dnd5e', 'tormenta20']);

/** Condições que só existem em mesa de fantasia. */
const FANTASY_CONDITIONS = new Set<MapConditionKey>([
  'charmed',
  'exhaustion',
  'petrified',
  'concentrating',
]);

/** Nomes das ferramentas do mapa no vocabulário do sistema da campanha. */
export function mapWords(systemId: string): { area: string; dungeon: string } {
  return FANTASY.has(systemId)
    ? { area: 'Área de magia', dungeon: 'masmorra' }
    : { area: 'Área de efeito', dungeon: 'planta de salas' };
}

/** Condições que o mestre pode pôr no token. As já gravadas continuam lidas por `MAP_CONDITIONS`. */
export function mapConditionsFor(systemId: string) {
  return MAP_CONDITIONS.filter(
    (condition) => FANTASY.has(systemId) || !FANTASY_CONDITIONS.has(condition.key),
  );
}
