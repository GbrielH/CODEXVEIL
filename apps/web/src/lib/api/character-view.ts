import {
  computeCyberpunkDerived,
  cyberpunkSheetSchema,
  humanitySign,
} from '@codexveil/rpg-systems/cyberpunk-red';

/**
 * O que a chave de um JOGADOR vê da ficha, inclusive da própria: os números que a tela esconde
 * dele ficam de fora (a Humanidade do Cyberpunk é segredo do mestre). O mestre vê tudo.
 */

type Row = Record<string, unknown>;
const isRow = (value: unknown): value is Row =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/**
 * Quem manda só um pedaço da ficha não apaga o resto: a parte que não veio (armas, inventário,
 * perícias…) continua como está guardada. Para esvaziar uma lista, mande-a vazia.
 */
export function keepMissingParts(stored: unknown, incoming: unknown): unknown {
  return isRow(stored) && isRow(incoming) ? { ...stored, ...incoming } : incoming;
}

/** O detalhe do dono pode incluir os PM. A projeção comum também atende ao Tomo. */
export function hideFromPlayers(systemId: string, sheet: unknown, ownSheet = false): unknown {
  if (systemId !== 'cyberpunk-red' || !isRow(sheet)) return sheet;
  const {
    humanity: _hidden,
    vessel: _vessel,
    improvementPoints,
    ipTarget: _target,
    ...visibleSheet
  } = sheet;
  const rest =
    ownSheet && typeof improvementPoints === 'number'
      ? { ...visibleSheet, improvementPoints }
      : visibleSheet;
  if (!Array.isArray(rest.cyberware)) return rest;
  return {
    ...rest,
    cyberware: rest.cyberware.map((piece: unknown) => {
      if (!isRow(piece)) return piece;
      const { humanityLost: _lost, humanityDice: _dice, costsHumanity: _costs, ...visible } = piece;
      return visible;
    }),
  };
}

/** O que a tela mostra no lugar do número: a frase "como você se sente" e a EMP atual. */
export function playerFeeling(systemId: string, sheet: unknown) {
  if (systemId !== 'cyberpunk-red') return {};
  const parsed = cyberpunkSheetSchema.safeParse(sheet);
  if (!parsed.success) return {};
  return {
    como_voce_se_sente: humanitySign(parsed.data).text,
    emp_atual: computeCyberpunkDerived(parsed.data).stats.emp,
  };
}

/**
 * O jogador devolve a ficha sem os números escondidos: eles voltam a valer o que está guardado.
 * O que ele mandar nesses campos é ignorado (só o mestre ajusta a Humanidade).
 */
export function keepHiddenNumbers(systemId: string, stored: unknown, incoming: unknown): unknown {
  if (systemId !== 'cyberpunk-red' || !isRow(incoming) || !isRow(stored)) return incoming;
  const lost = new Map(
    (Array.isArray(stored.cyberware) ? stored.cyberware : [])
      .filter(isRow)
      .map((piece) => [piece.id, piece.humanityLost]),
  );
  const { humanity: _sent, vessel: _vessel, ...rest } = incoming;
  return {
    ...rest,
    ...(stored.humanity === undefined ? {} : { humanity: stored.humanity }),
    ...(stored.vessel === undefined ? {} : { vessel: stored.vessel }),
    ...(rest.improvementPoints === undefined && stored.improvementPoints !== undefined
      ? { improvementPoints: stored.improvementPoints }
      : {}),
    ...(Array.isArray(rest.cyberware)
      ? {
          cyberware: rest.cyberware.map((piece: unknown) => {
            if (!isRow(piece)) return piece;
            const {
              humanityLost: _ignored,
              humanityDice: _dice,
              costsHumanity: _costs,
              ...visible
            } = piece;
            const known = lost.get(piece.id);
            return known === undefined ? visible : { ...visible, humanityLost: known };
          }),
        }
      : {}),
  };
}

/**
 * O mestre manda a ficha com a Humanidade em números: `full` diz ao banco que eles valem (sem isso
 * ele guarda os que já tinha, como faz com a ficha que vem do jogador).
 */
export function withFullHumanity(systemId: string, sheet: unknown): unknown {
  if (systemId !== 'cyberpunk-red' || !isRow(sheet) || !isRow(sheet.humanity)) return sheet;
  return { ...sheet, humanity: { ...sheet.humanity, full: true } };
}

/**
 * Regravar a ficha inteira não apaga o que o veículo já tinha: campo que não veio (de quem guardou a
 * ficha antes de placa, apelido e visual existirem) fica como está; para limpar, mande-o vazio. O nome é
 * o do modelo e a placa só muda pela troca paga: nos dois vale sempre o guardado. A comparação é com a
 * ficha lida, porque a placa de um veículo antigo ainda pode estar só nas notas.
 */
export function keepVehicleFields(systemId: string, stored: unknown, incoming: unknown): unknown {
  if (systemId !== 'cyberpunk-red' || !isRow(incoming)) return incoming;
  // A ficha do mestre também pode vir de uma versão anterior da API.
  const preserved = isRow(stored)
    ? {
        ...incoming,
        ...(incoming.improvementPoints === undefined && stored.improvementPoints !== undefined
          ? { improvementPoints: stored.improvementPoints }
          : {}),
        ...(incoming.vessel === undefined && stored.vessel !== undefined
          ? { vessel: stored.vessel }
          : {}),
      }
    : incoming;
  const { vehicles } = preserved;
  const read = cyberpunkSheetSchema.safeParse(stored);
  if (!Array.isArray(vehicles) || !read.success) return preserved;
  const saved = new Map(read.data.vehicles.map((vehicle) => [vehicle.id, vehicle]));
  return {
    ...preserved,
    vehicles: vehicles.map((vehicle: unknown) => {
      const known = isRow(vehicle) ? saved.get(String(vehicle.id)) : undefined;
      if (!known || !isRow(vehicle)) return vehicle;
      const { name, plate, plates } = known;
      return { ...known, ...vehicle, name, plate, plates };
    }),
  };
}
