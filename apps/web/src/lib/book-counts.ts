/** Resumo do conteúdo de um livro importado ("12 espécies · 300 magias"), nos termos do sistema. */
const COUNT_LABELS: [string, string, string][] = [
  ['species', 'espécie', 'espécies'],
  ['class', 'classe', 'classes'],
  ['subclass', 'subclasse', 'subclasses'],
  ['background', 'antecedente', 'antecedentes'],
  ['feat', 'talento', 'talentos'],
  ['spell', 'magia', 'magias'],
  ['monster', 'monstro', 'monstros'],
  ['magic_item', 'item mágico', 'itens mágicos'],
];

const T20_COUNT_LABELS: [string, string, string][] = [
  ['species', 'raça', 'raças'],
  ['class', 'classe', 'classes'],
  ['background', 'origem', 'origens'],
  ['deity', 'divindade', 'divindades'],
  ['feat', 'poder', 'poderes'],
  ['spell', 'magia', 'magias'],
  ['equipment', 'equipamento', 'equipamentos'],
  ['magic_item', 'item mágico', 'itens mágicos'],
  ['monster', 'ameaça', 'ameaças'],
];

const ASSIMILACAO_COUNT_LABELS: [string, string, string][] = [
  ['section', 'seção', 'seções'],
  ['characteristic', 'característica', 'características'],
  ['assimilation', 'carta de Assimilação', 'cartas de Assimilação'],
  ['artifact', 'artefato', 'artefatos'],
  ['event', 'carta de Evento', 'cartas de Evento'],
];

const TRIANGLE_COUNT_LABELS: [string, string, string][] = [
  ['arc_anomaly', 'Anomalia', 'Anomalias'],
  ['arc_reality', 'Realidade', 'Realidades'],
  ['arc_competency', 'Competência', 'Competências'],
  ['anomalous_ability', 'habilidade anômala', 'habilidades anômalas'],
  ['requisition', 'requisição', 'requisições'],
  ['locked_document', 'documento bloqueado', 'documentos bloqueados'],
  ['section', 'página', 'páginas'],
];

const ORDEM2_COUNT_LABELS: [string, string, string][] = [
  ['mission', 'missão', 'missões'],
  ['scene', 'cena', 'cenas'],
  ['point_of_interest', 'ponto de interesse', 'pontos de interesse'],
  ['creature', 'criatura', 'criaturas'],
  ['map', 'mapa', 'mapas'],
  ['tool', 'ferramenta', 'ferramentas'],
  ['section', 'página', 'páginas'],
];

const CYBERPUNK_COUNT_LABELS: [string, string, string][] = [
  ['cp_role', 'papel', 'papéis'],
  ['cp_gear', 'equipamento', 'equipamentos'],
  ['cp_cyberware', 'cyberware', 'cyberwares'],
  ['cp_program', 'programa', 'programas'],
  ['cp_injury', 'lesão crítica', 'lesões críticas'],
  ['cp_lifepath', 'tabela de lifepath', 'tabelas de lifepath'],
  ['section', 'página', 'páginas'],
  ['cp_gm', 'página do mestre', 'páginas do mestre'],
];

function labelsFor(systemId: string): [string, string, string][] {
  return systemId === 'tormenta20'
    ? T20_COUNT_LABELS
    : systemId === 'assimilacao'
      ? ASSIMILACAO_COUNT_LABELS
      : systemId === 'triangle-agency'
        ? TRIANGLE_COUNT_LABELS
        : systemId === 'ordem2'
          ? ORDEM2_COUNT_LABELS
          : systemId === 'cyberpunk-red'
            ? CYBERPUNK_COUNT_LABELS
            : COUNT_LABELS;
}

/**
 * Diferença entre o exemplar do dono da campanha e o exemplar da pessoa do mesmo livro
 * ("13 magias e 1 monstro a menos"). Cada conta importa o próprio exemplar; quem importou uma
 * versão anterior do pacote fica com menos entradas. `null` quando batem.
 */
export function describeBookCountDifference(
  campaignCounts: Record<string, number>,
  ownCounts: Record<string, number>,
  systemId = 'dnd5e',
): string | null {
  const fewer: string[] = [];
  const more: string[] = [];
  for (const [kind, one, many] of labelsFor(systemId)) {
    const diff = (ownCounts[kind] ?? 0) - (campaignCounts[kind] ?? 0);
    if (diff === 0) continue;
    const text = `${Math.abs(diff)} ${Math.abs(diff) === 1 ? one : many}`;
    (diff > 0 ? fewer : more).push(text);
  }
  const join = (parts: string[]) =>
    parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts.at(-1)}` : (parts[0] ?? '');
  const out: string[] = [];
  if (fewer.length) out.push(`${join(fewer)} a menos`);
  if (more.length) out.push(`${join(more)} a mais`);
  return out.length ? out.join('; ') : null;
}

export function describeBookCounts(counts: Record<string, number>, systemId = 'dnd5e'): string {
  const labels = labelsFor(systemId);
  return labels
    .filter(([kind]) => (counts[kind] ?? 0) > 0)
    .map(([kind, one, many]) => `${counts[kind]} ${counts[kind] === 1 ? one : many}`)
    .join(' · ');
}
