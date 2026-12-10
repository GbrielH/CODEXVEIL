/**
 * Equipamento inicial e Escassez (Assimilação RPG, livro base, Cap. 3: Equipamentos iniciais,
 * p. 90; Escassez, p. 94). O livro dá nove pacotes de cinco itens; se o(a) Assimilador(a)
 * quiser, cada jogador(a) escolhe até mais três equipamentos comuns OU um Artefato, obedecendo o
 * teto de Escassez da campanha. Vestuário, cantil e mochila não são anotados.
 */
import type { AssimilacaoSheet } from './sheet';

export const ASSIMILACAO_SCARCITY_LABELS = [
  'Abundante',
  'Corriqueiro',
  'Comum',
  'Incomum',
  'Atípico',
  'Raro',
  'Quase Extinto',
] as const;

export interface AssimilacaoPackage {
  id: string;
  name: string;
  items: readonly string[];
}

export const ASSIMILACAO_STARTING_PACKAGES: readonly AssimilacaoPackage[] = [
  {
    id: 'combatente',
    name: 'Combatente',
    items: ['Bebida', 'Corda (15 metros)', 'Faca', 'Arma branca', 'Arma branca'],
  },
  {
    id: 'curandeiro',
    name: 'Curandeiro',
    items: ['Álcool', 'Curativos', 'Faca', 'Kit de costura', 'Serrote'],
  },
  {
    id: 'desbravador',
    name: 'Desbravador',
    items: ['Bússola', 'Facão', 'Mapas úteis', 'Saco de dormir', 'Tenda desmontável'],
  },
  {
    id: 'estudioso',
    name: 'Estudioso',
    items: ['Caderno de notas', 'Caixa de velas', 'Canivete', 'Kit de escrita', 'Três livros'],
  },
  {
    id: 'mercador',
    name: 'Mercador',
    items: ['Ábaco', 'Balança', 'Caderno de notas', 'Kit de escrita', 'Mapas úteis'],
  },
  {
    id: 'nomade',
    name: 'Nômade',
    items: ['Aljava com 10 flechas', 'Arco', 'Facão', 'Manto camuflado', 'Sinalizador'],
  },
  {
    id: 'infiltrador',
    name: 'Infiltrador',
    items: ['Corda (15 metros)', 'Faca', 'Gazuas', 'Manto camuflado', 'Pé de cabra'],
  },
  {
    id: 'selvagem',
    name: 'Selvagem',
    items: ['Faca de osso', 'Lança', 'Pintura ritualística', 'Rede de dormir', 'Rede de pesca'],
  },
  {
    id: 'sobrevivente',
    name: 'Sobrevivente',
    items: ['Corda (15 metros)', 'Faca', 'Machado', 'Pederneira', 'Saco de dormir'],
  },
];

/** Itens do pacote escolhido, prontos para o inventário (a Escassez fica a cargo do mestre). */
export function assimilacaoPackageItems(packageId: string): AssimilacaoSheet['equipment']['items'] {
  const found = ASSIMILACAO_STARTING_PACKAGES.find((entry) => entry.id === packageId);
  return (found?.items ?? []).map((name) => ({
    name,
    scarcity: 1,
    artifact: false,
    origin: 'pacote' as const,
    notes: '',
  }));
}

/**
 * Problemas do equipamento inicial (lista vazia = dentro das regras): extras são no máximo três
 * comuns ou um Artefato (não os dois), e cada extra respeita o teto de Escassez da campanha.
 */
export function assimilacaoStartingEquipmentIssues(
  sheet: Pick<AssimilacaoSheet, 'equipment'>,
  scarcityCap: number,
): string[] {
  const extras = sheet.equipment.items.filter((item) => item.origin === 'inicial');
  const artifacts = extras.filter((item) => item.artifact);
  const common = extras.filter((item) => !item.artifact);
  const issues: string[] = [];
  if (artifacts.length > 1) issues.push('Na criação entra no máximo um Artefato.');
  if (artifacts.length > 0 && common.length > 0)
    issues.push('Na criação: até três equipamentos comuns OU um Artefato, não os dois.');
  if (common.length > 3)
    issues.push('Na criação entram no máximo três equipamentos comuns extras.');
  for (const item of extras)
    if (item.scarcity > scarcityCap)
      issues.push(
        `${item.name}: Escassez ${item.scarcity} passa do teto da campanha (${scarcityCap}).`,
      );
  return issues;
}
