import {
  findSystem,
  isSystemId,
  SYSTEM_DESCRIPTIONS,
  SYSTEM_IDS,
  type SystemId,
} from '@codexveil/rpg-systems';
import {
  CP_GLOSSARY,
  CP_NO_LEVEL,
  CP_SP_RULE,
  CP_THERAPY_HELP,
  cpRoleHelp,
  cpSheetTabs,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { SYSTEM_QUICK_GUIDES, guideCardText } from '@codexveil/rpg-systems/guides';
import { ORDEM2_GUIDE, ORDEM2_TERMS } from '@codexveil/rpg-systems/ordem2';
import {
  SDS_ABILITIES,
  SDS_ANIMALS,
  SDS_BASE_ACTIONS,
  SDS_BASE_DEFENSE,
  SDS_BASE_HP,
  SDS_BASE_INITIATIVE,
  SDS_CREATION_ABILITIES,
  SDS_CREATION_ATTRIBUTE_POINTS,
  SDS_CRIMES,
  SDS_CRITICAL_FAIL,
  SDS_CRITICAL_HIT,
  SDS_DEFENSE_MODS,
  SDS_DRUNK,
  SDS_DRUNK_STATE,
  SDS_DUEL_HELP,
  SDS_FATE_PER_SESSION,
  SDS_HAND_RANKING,
  SDS_HAZARDS,
  SDS_HOUSE_RULES,
  SDS_LOYALTY,
  SDS_MANEUVERS,
  SDS_NPC_ABILITIES,
  SDS_NPC_REACTIONS,
  SDS_PLANTS,
  SDS_SHOP,
  SDS_SURRENDER,
  SDS_SWEET_EMOTION,
  SDS_TERMS,
  SDS_TORMENTS,
  SDS_WEAPONS,
  SDS_WEAPON_MODS,
  SDS_XP_QUESTIONS,
  sdsAttributeHints,
  sdsAttributeLabels,
} from '@codexveil/rpg-systems/som-das-seis';
import { TRIANGLE_TERMS } from '@codexveil/rpg-systems/triangle-agency';

/**
 * O que o Tomo sabe do Codexveil: os sistemas, onde fica cada coisa na tela e o resumo das regras
 * do sistema em jogo. As regras vêm dos mesmos textos de ajuda das fichas (site e app), então a
 * resposta dele e a tela não se contradizem, e nenhum número é escrito de novo aqui.
 */

/** Sistemas que a plataforma roda, para o Tomo não dizer que falta algum. */
export const TOMO_SYSTEMS = SYSTEM_IDS.map(
  (id) => `${findSystem(id)?.name ?? id}: ${SYSTEM_DESCRIPTIONS[id]}`,
).join('\n');

/** Mapa das telas. Mudou uma aba ou um botão? Atualize aqui também. */
const SCREENS = `Menu: Painel, Campanhas, Personagens, Call, Modo Festa, Amigos, Meus livros, Meus dados (a aparência dos dados de rolar: cor, desenho e aura), a Taverna e o Perfil.
Taverna (no pé do menu; no app, o botão da caneca): conversas que somem em 24 horas. Três lugares: Tomo (só a pessoa vê), Campanhas (toda a mesa lê) e Amigos (só os dois). Numa conversa, "Chamar o Tomo" põe @tomo na mensagem.
Abas da campanha, nesta ordem: Visão geral, Jogo, Sessão, Mapa, Dados, Biblioteca, e depois Meu personagem (jogador), Livros, Anotações, Momentos, Links; o mestre tem também Convites e Configurações.
- Visão geral: grupo e personagens. Jogador que já tem personagem do mesmo sistema usa "Adicionar personagem existente" e toca em Vincular; dá para desvincular depois sem apagar a ficha.
- Jogo: mapa ativo, combate, iniciativa e, para o mestre, a Mesa do mestre. Não existe mais uma aba "Mesa do mestre" separada.
- Guia rápido: duas abas. "Guia do sistema" tem as regras do jogo em cartões de consulta (testes, combate, recursos e o que é só do sistema), com índice e busca, igual para mestre e jogadores. "Como usar o Codexveil" explica as telas. Fora da campanha, o mesmo guia abre em Personagens, botão "Guia dos sistemas".
- Sessão: roteiro, lista de sessões, revelações e anexos juntos; o mestre também envia ali vídeos que abrem em tela cheia para todos (cutscene). O mestre libera cada trecho para os jogadores; antes de liberar, só ele vê. Não existe mais uma aba "Revelações".
- Mapa: mapas, névoa e tokens. Dados: rolador e mural (o mestre pode rolar em segredo). Biblioteca: NPCs, criaturas e itens; o jogador só vê o que foi liberado. O mestre organiza em grupos, marca mortos e arquivados e tem as abas Personalizada (pastas livres) e Vídeos.
- Configurações (mestre): capa, aura animada do card, regras da campanha e arquivar.
Perfil: aparência, nível dos efeitos animados (completo, leve ou desligado) e "Conectar o Muse", que cria uma chave para um assistente de fora ler e montar campanhas pela API. A chave aparece uma vez, tem permissões escolhidas e pode ser revogada ali. Criar a chave é só no site.
O app do celular tem as mesmas fichas e campanhas; configurar campanha, token e chave do Muse é no site.`;

const list = (entries: readonly string[]) => entries.map((entry) => `- ${entry}`).join('\n');

/** Tabela do sistema em uma linha compacta, sem as chaves internas. */
const table = (name: string, rows: unknown) =>
  `${name}: ${JSON.stringify(rows, (key, value: unknown) => (key === 'key' ? undefined : value))}`;

const cyberpunk = (isGm: boolean) =>
  [
    'Cyberpunk RED no Codexveil:',
    CP_NO_LEVEL,
    list(Object.values(CP_GLOSSARY)),
    list(Object.values(cpRoleHelp).map((role) => `${role.term}. ${role.ability}`)),
    `Armadura: ${CP_SP_RULE}`,
    `Terapia: ${CP_THERAPY_HELP}`,
    `Abas da ficha: ${cpSheetTabs(true)
      .map((tab) => tab.label)
      .join(', ')}.`,
    'Mercado: antes de comprar cromo, a tela confere base, espaço, dinheiro e peça repetida. Braço, perna e olho pedem o lado do corpo (esquerdo ou direito); peça que não cabe explica o motivo. A busca aceita apelidos e sinônimos.',
    isGm
      ? 'Humanidade: o mestre vê os números no Painel de Humanidade, na aba Jogo, e ajusta com motivo; o jogador só vê a frase "como você se sente".'
      : 'Humanidade: o número é segredo do mestre. NUNCA diga, calcule nem estime a Humanidade ou a perda de cada implante; fale só da frase "como você se sente" e da EMP que aparece na ficha.',
    'Os textos do livro vêm do pacote que cada pessoa importou. Se não souber um número, diga em que tela ele aparece em vez de inventar.',
  ].join('\n');

const somDasSeis = (isGm: boolean) =>
  [
    'O Som das Seis no Codexveil (Ramon Mineiro, CC BY-SA 4.0):',
    list(Object.values(SDS_TERMS)),
    list(
      (Object.keys(sdsAttributeLabels) as (keyof typeof sdsAttributeLabels)[]).map(
        (key) => `${sdsAttributeLabels[key]}: ${sdsAttributeHints[key]}`,
      ),
    ),
    `Base de toda personagem: ${SDS_BASE_HP} PV, Defesa ${SDS_BASE_DEFENSE}, ${SDS_BASE_ACTIONS} ação e Iniciativa ${SDS_BASE_INITIATIVE}. Na criação: ${SDS_CREATION_ATTRIBUTE_POINTS} pontos de atributo e ${SDS_CREATION_ABILITIES} habilidades.`,
    `${SDS_DRUNK_STATE.label}: ${SDS_DRUNK_STATE.effect}. ${SDS_DRUNK_STATE.note}`,
    `Cartas de Sina: a Juíza dá quando o Tormento da personagem entra em cena; no máximo ${SDS_FATE_PER_SESSION} por sessão.`,
    `Duelo: ${SDS_DUEL_HELP}`,
    `Regras da casa do Codexveil (diga que são da casa): ${SDS_HOUSE_RULES.backgroundPoints} ${SDS_HOUSE_RULES.levelUp}`,
    table('Habilidades', SDS_ABILITIES),
    table('Manobras', SDS_MANEUVERS),
    table('Sweet Emotion por nível', SDS_SWEET_EMOTION),
    table('Tormentos', SDS_TORMENTS),
    table('Crimes e recompensas', SDS_CRIMES),
    table('Armas', SDS_WEAPONS),
    table('Modificações de arma', SDS_WEAPON_MODS),
    table('Proteções', SDS_DEFENSE_MODS),
    table('Loja (preços em centavos)', SDS_SHOP),
    table('Plantas', SDS_PLANTS),
    table('Lealdade da montaria', SDS_LOYALTY),
    table('Acerto crítico', SDS_CRITICAL_HIT),
    table('Falha crítica', SDS_CRITICAL_FAIL),
    table('Render-se', SDS_SURRENDER),
    table('Embriaguez', SDS_DRUNK),
    table('Perigos', SDS_HAZARDS),
    table('Mãos do duelo', SDS_HAND_RANKING),
    table('Perguntas de XP', SDS_XP_QUESTIONS),
    ...(isGm
      ? [
          table('Reações de NPC (só a Juíza)', SDS_NPC_REACTIONS),
          table('Habilidades de NPC (só a Juíza)', SDS_NPC_ABILITIES),
          table('Animais (só a Juíza)', SDS_ANIMALS),
        ]
      : []),
    'A aba Fronteira (só a Juíza) sorteia paisagens, cidades, gangues, procurados e viagens.',
  ].join('\n');

const triangle = () =>
  ['Triangle Agency no Codexveil:', list(Object.values(TRIANGLE_TERMS))].join('\n');

const ordem2 = () =>
  [
    'Ordem Paranormal RPG 2 (playtest) no Codexveil:',
    list(Object.values(ORDEM2_TERMS)),
    'Para começar uma ficha:',
    list(ORDEM2_GUIDE),
  ].join('\n');

const RULES: Partial<Record<SystemId, (isGm: boolean) => string>> = {
  'cyberpunk-red': cyberpunk,
  'som-das-seis': somDasSeis,
  'triangle-agency': triangle,
  ordem2,
};

/** Base do Tomo para esta conversa: telas sempre; regras só do sistema em jogo. */
export function tomoKnowledge(scope: { systemId?: string | null; isGm?: boolean }): string {
  const rules =
    scope.systemId && isSystemId(scope.systemId)
      ? RULES[scope.systemId]?.(scope.isGm ?? false)
      : '';
  const guide =
    scope.systemId && isSystemId(scope.systemId) ? SYSTEM_QUICK_GUIDES[scope.systemId] : null;
  return [
    `Sistemas do Codexveil:\n${TOMO_SYSTEMS}`,
    `Onde fica cada coisa:\n${SCREENS}`,
    ...(rules ? [rules] : []),
    ...(guide
      ? [
          `Guia do sistema (aba Guia rápido da campanha; indique o cartão quando ajudar):\n${guide.cards.map(guideCardText).join('\n')}`,
        ]
      : []),
  ].join('\n\n');
}
