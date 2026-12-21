import { getSystem, SYSTEM_IDS } from '@codexveil/rpg-systems';
import { z } from 'zod';

/**
 * Ações que o Tomo pode propor a qualquer pessoa. O modelo escreve cada proposta num bloco
 * ```tomo-acao { ... } ``` no fim da resposta; o chat mostra uma prévia e só grava quando a pessoa
 * confirma. O servidor valida de novo e grava com as permissões dela (o RLS decide o que pode).
 */
const text = (max: number) => z.string().trim().max(max).default('');
const required = (max: number) => z.string().trim().min(1).max(max);
const system = z.enum(SYSTEM_IDS);
const category = z
  .enum(['weapon', 'armor', 'gear', 'consumable', 'tool', 'treasure', 'other'])
  .catch('gear');

export const tomoActionSchema = z.discriminatedUnion('acao', [
  z.object({
    acao: z.literal('criar_campanha'),
    nome: required(80),
    descricao: text(2000),
    sistema: system,
  }),
  z.object({
    acao: z.literal('criar_personagem'),
    sistema: system,
    nome: required(80),
    altura: text(40),
    idade: text(40),
    aparencia: text(4000),
    personalidade: text(4000),
    historia: text(20000),
  }),
  z.object({
    acao: z.literal('criar_anotacao'),
    titulo: required(120),
    texto: text(20000),
    visibilidade: z.enum(['grupo', 'mestre', 'so_eu']).catch('so_eu'),
  }),
  z.object({
    acao: z.literal('criar_criatura'),
    tipo: z.enum(['npc', 'monstro']),
    nome: required(80),
    subtitulo: text(80),
    descricao: text(4000),
    segredos: text(8000),
    tamanho: z.enum(['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan']).catch('medium'),
    /** Ficha de estatísticas no formato do sistema da campanha (o servidor confere). */
    estatisticas: z.record(z.string(), z.unknown()).optional(),
  }),
  z.object({
    acao: z.literal('criar_encontro'),
    titulo: required(120),
    criaturas: z
      .array(
        z.object({
          nome: required(80),
          tipo: z.enum(['npc', 'monstro']).catch('monstro'),
          quantidade: z.number().int().min(1).max(12).catch(1),
          tamanho: z
            .enum(['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan'])
            .catch('medium'),
          descricao: text(2000),
          estatisticas: z.record(z.string(), z.unknown()).optional(),
        }),
      )
      .min(1)
      .max(8),
    sessao: z.number().int().min(1).max(100000).optional(),
  }),
  z.object({
    acao: z.literal('bloco_no_roteiro'),
    sessao: z.number().int().min(1).max(100000),
    tipo: z.enum(['paragrafo', 'titulo', 'nota_do_mestre']).catch('paragrafo'),
    texto: required(20000),
  }),
  z.object({
    acao: z.literal('editar_bloco_roteiro'),
    sessao: z.number().int().min(1).max(100000),
    /** Trecho que identifica o bloco (parte do texto atual). */
    trecho: required(300),
    novo_texto: required(20000),
  }),
  z.object({
    acao: z.literal('criar_mapa'),
    sessao: z.number().int().min(1).max(100000),
    nome: required(80),
    /** Com quadradinhos ou só a imagem: sem padrão silencioso. */
    grid: z.boolean(),
    colunas: z.number().int().min(5).max(100).catch(30),
    linhas: z.number().int().min(5).max(100).catch(20),
    ativar: z.boolean().catch(false),
  }),
  z.object({
    acao: z.literal('criar_item'),
    nome: required(120),
    categoria: category,
    raridade: text(60),
    valor: text(60),
    descricao: text(8000),
    visivel_ao_grupo: z.boolean().catch(false),
  }),
  z.object({ acao: z.literal('criar_sessao'), titulo: required(120) }),
  z.object({
    acao: z.literal('nota_na_sessao'),
    sessao: z.number().int().min(1).max(100000),
    texto: required(20000),
  }),
  z.object({
    acao: z.literal('criar_quadro'),
    titulo: required(80),
    notas: z.array(z.string().trim().min(1).max(2000)).max(24).default([]),
  }),
  z.object({
    acao: z.literal('editar_personagem'),
    nome: z.string().trim().max(80).optional(),
    aparencia: z.string().trim().max(4000).optional(),
    personalidade: z.string().trim().max(4000).optional(),
    historia: z.string().trim().max(20000).optional(),
  }),
  z.object({
    acao: z.literal('ajustar_recurso'),
    recurso: z.enum(['pv', 'pm', 'dinheiro']),
    operacao: z.enum(['dano', 'cura', 'gastar', 'receber', 'definir']),
    valor: z.number().int().min(0).max(1_000_000),
    /** D&D: moeda (cp, sp, ep, gp, pp); padrão ouro. */
    moeda: z.enum(['cp', 'sp', 'ep', 'gp', 'pp']).catch('gp').optional(),
  }),
  z.object({
    acao: z.literal('habilidade_no_personagem'),
    tipo: z.enum(['habilidade', 'poder', 'magia', 'talento']).catch('habilidade'),
    nome: required(120),
    descricao: text(8000),
  }),
  z.object({
    acao: z.literal('item_no_personagem'),
    nome: required(120),
    categoria: category,
    quantidade: z.number().int().min(1).max(9999).catch(1),
    descricao: text(4000),
  }),
]);
export type TomoAction = z.output<typeof tomoActionSchema>;

const BLOCK = /```tomo-acao\s*([\s\S]*?)```/g;
const MAX_ACTIONS = 5;

/**
 * Separa o texto da resposta das ações propostas. Um bloco ainda aberto (resposta chegando) some
 * do texto, para o JSON não piscar na tela; blocos inválidos são descartados.
 */
export function extractTomoActions(text: string): { text: string; actions: TomoAction[] } {
  const actions: TomoAction[] = [];
  for (const match of text.matchAll(BLOCK)) {
    if (actions.length >= MAX_ACTIONS) break;
    try {
      const parsed = tomoActionSchema.safeParse(JSON.parse(match[1] ?? ''));
      if (parsed.success) actions.push(parsed.data);
    } catch {
      // JSON inválido: ignora a proposta.
    }
  }
  let clean = text.replace(BLOCK, '');
  const open = clean.indexOf('```tomo-acao');
  if (open >= 0) clean = clean.slice(0, open);
  return { text: clean.trim(), actions };
}

const systemName = (id: (typeof SYSTEM_IDS)[number]) => getSystem(id).name;

export function describeTomoAction(action: TomoAction): { title: string; detail: string } {
  switch (action.acao) {
    case 'criar_campanha':
      return {
        title: `Criar campanha (${systemName(action.sistema)}): ${action.nome}`,
        detail: action.descricao,
      };
    case 'criar_personagem':
      return {
        title: `Começar personagem (${systemName(action.sistema)}): ${action.nome}`,
        detail: ['Abre a criação já preenchida para você terminar.', action.aparencia]
          .filter(Boolean)
          .join(' '),
      };
    case 'criar_anotacao':
      return { title: `Criar anotação pessoal: ${action.titulo}`, detail: action.texto };
    case 'criar_criatura':
      return {
        title: `Criar ${action.tipo === 'npc' ? 'NPC' : 'monstro'}: ${action.nome}`,
        detail: [action.subtitulo, action.descricao].filter(Boolean).join(' · '),
      };
    case 'criar_encontro':
      return {
        title: `Montar encontro: ${action.titulo}`,
        detail: [
          action.criaturas.map((entry) => `${entry.quantidade}× ${entry.nome}`).join(', '),
          'Cria as criaturas na biblioteca (ocultas), põe os tokens no mapa ativo e cita no roteiro, se houver sessão.',
        ].join(' · '),
      };
    case 'bloco_no_roteiro':
      return {
        title: `Adicionar ao roteiro da sessão ${action.sessao} (${{ paragrafo: 'parágrafo', titulo: 'título', nota_do_mestre: 'nota do mestre' }[action.tipo]})`,
        detail: action.texto,
      };
    case 'editar_bloco_roteiro':
      return {
        title: `Editar o roteiro da sessão ${action.sessao}`,
        detail: `Trecho: “${action.trecho}” → ${action.novo_texto}`,
      };
    case 'criar_mapa':
      return {
        title: `Criar mapa: ${action.nome}`,
        detail: `Sessão ${action.sessao} · ${action.grid ? 'com grid' : 'sem grid'} · ${action.colunas}×${action.linhas}${action.ativar ? ' · fica ativo para a mesa' : ''}. A imagem de fundo você envia na aba Mapa.`,
      };
    case 'criar_item':
      return {
        title: `Criar item na biblioteca: ${action.nome}`,
        detail: [action.raridade, action.valor, action.descricao].filter(Boolean).join(' · '),
      };
    case 'criar_sessao':
      return {
        title: `Criar sessão: ${action.titulo}`,
        detail: 'Fica como rascunho (não publicada) até você publicar.',
      };
    case 'nota_na_sessao':
      return { title: `Nota do mestre na sessão ${action.sessao}`, detail: action.texto };
    case 'criar_quadro':
      return {
        title: `Criar quadro: ${action.titulo}`,
        detail: action.notas.length
          ? `${action.notas.length} nota(s): ${action.notas.slice(0, 3).join(' · ')}`
          : '',
      };
    case 'editar_personagem':
      return {
        title: `Alterar a ficha${action.nome ? `: nome → ${action.nome}` : ''}`,
        detail: [
          action.aparencia && 'aparência',
          action.personalidade && 'personalidade',
          action.historia && 'história',
        ]
          .filter(Boolean)
          .join(', '),
      };
    case 'ajustar_recurso': {
      const what = { pv: 'PV', pm: 'PM', dinheiro: 'dinheiro' }[action.recurso];
      const verb = {
        dano: 'Dano em',
        cura: 'Curar',
        gastar: 'Gastar',
        receber: 'Receber',
        definir: 'Definir',
      }[action.operacao];
      return { title: `${verb} ${what}: ${action.valor}`, detail: '' };
    }
    case 'habilidade_no_personagem':
      return {
        title: `Adicionar à ficha (${action.tipo}): ${action.nome}`,
        detail: action.descricao,
      };
    case 'item_no_personagem':
      return {
        title: `Adicionar ao inventário: ${action.quantidade}× ${action.nome}`,
        detail: action.descricao,
      };
  }
}

/** Instruções do modelo: o que ele pode propor, conforme a página e o papel da pessoa. */
/** Formato da ficha de estatísticas que o Tomo preenche, por sistema. */
function statsGuide(systemId: string | null | undefined): string {
  if (systemId === 'tormenta20')
    return '  Tormenta20 ("estatisticas"): {"type":"Humanoide","challenge":"1","initiative":2,"defense":15,"hitPoints":20,"manaPoints":null,"speed":"9m","melee":"Espada +6 (1d8+3)","ranged":"","attributes":{"for":2,"des":1,"con":2,"int":0,"sab":0,"car":-1},"skills":"Percepção +4","abilities":[{"name":"...","text":"..."}],"equipment":""}.';
  if (systemId === 'assimilacao')
    return '  Assimilação RPG ("estatisticas"): {"kind":"Infectado","pool":{"d6":0,"d10":2,"d12":1},"neutralize":3,"health":6,"activations":[{"name":"...","cost":"2C","text":"..."}],"notes":"..."}.';
  if (systemId === 'cyberpunk-red')
    return '  Cyberpunk RED ("estatisticas"): {"kind":"Ganger","hp":35,"spBody":7,"spHead":7,"ref":5,"move":5,"body":5,"evasion":8,"attacks":[{"name":"Pistola pesada","bonus":10,"damage":"3d6","notes":""}],"skills":"Percepção 8","gear":"","notes":""}.';
  if (systemId === 'som-das-seis')
    return '  O Som das Seis ("estatisticas"): {"np":1,"important":false,"hp":9,"defense":5,"actions":1,"damage":"1d6","abilities":"...","notes":"..."} (np de 1 a 6).';
  if (systemId === 'triangle-agency')
    return '  Triangle Agency ("estatisticas" de uma Anomalia): {"codename":"...","focus":"...","domain":"...","behavior":"...","chaos":0,"harm":1,"notes":"..."}.';
  if (systemId === 'ordem2')
    return '  Ordem Paranormal 2 ("estatisticas"): {"description":"...","strategy":"...","hitPoints":10,"determination":null,"armor":0,"actions":[{"name":"...","kind":"corpo-a-corpo","dice":"1d8+1d6","damage":"RA+3","text":"..."}],"abilities":[{"name":"...","text":"..."}],"notes":"..."} (kind: corpo-a-corpo, distancia, geral, outro).';
  return '  D&D 5e ("estatisticas"): {"creatureType":"Morto-vivo","alignment":"Caótico e Mau","armorClass":13,"hitPoints":22,"hitPointFormula":"5d8","speed":"9 m","abilities":{"str":12,"dex":14,"con":10,"int":6,"wis":8,"cha":5},"senses":"Visão no escuro 18 m","languages":"","challengeRating":"1","traits":[{"name":"...","description":"..."}],"actions":[{"name":"...","description":"..."}]}.';
}

export function tomoActionsPrompt(scope: {
  campaignRole: 'gm' | 'player' | null;
  characterEditable: boolean;
  systemId?: string | null;
}): string {
  const lines = [
    'Você pode PROPOR ações que a pessoa confirma num cartão antes de gravar. Proponha quando ela pedir para criar, anotar, montar ou registrar algo. Escreva a resposta normalmente e, no fim, um bloco por ação (no máximo 5), assim:',
    '```tomo-acao',
    '{"acao":"criar_anotacao","titulo":"...","texto":"...","visibilidade":"so_eu"}',
    '```',
    'O JSON precisa ser válido, numa linha. Diga que ela confirma no cartão abaixo. Nunca afirme que já gravou.',
    'Ações disponíveis agora:',
    `- criar_campanha: {"acao":"criar_campanha","nome":"...","descricao":"...","sistema":"<código>"} (a pessoa vira mestre dela). Códigos de sistema: ${SYSTEM_IDS.map((id) => `${id} = ${systemName(id)}`).join(', ')}.`,
    '- criar_personagem: {"acao":"criar_personagem","sistema":"<código>","nome":"...","altura":"...","idade":"...","aparencia":"...","personalidade":"...","historia":"..."}: abre o assistente de criação já preenchido; classe, raça e atributos ela escolhe lá. É só para o personagem que a PRÓPRIA pessoa vai jogar.',
  ];
  if (scope.campaignRole) {
    lines.push(
      '- criar_anotacao (nesta campanha; anotações são pessoais, só a pessoa lê): {"acao":"criar_anotacao","titulo":"...","texto":"..."}.',
    );
  }
  if (scope.campaignRole === 'gm') {
    lines.push(
      '- criar_criatura: {"acao":"criar_criatura","tipo":"npc" ou "monstro","nome":"...","subtitulo":"...","descricao":"...","segredos":"...","tamanho":"medium","estatisticas":{...}} (tiny, small, medium, large, huge, gargantuan); fica oculta dos jogadores; "segredos" só o mestre vê. Sempre que fizer sentido (monstro, chefe, inimigo), preencha "estatisticas" no formato do sistema da campanha, abaixo.',
      statsGuide(scope.systemId),
      '- criar_encontro: {"acao":"criar_encontro","titulo":"...","criaturas":[{"nome":"...","tipo":"monstro","quantidade":2,"tamanho":"medium","descricao":"...","estatisticas":{...}}],"sessao":<número, opcional>}: cria as criaturas, põe os tokens no mapa ativo e cita no roteiro da sessão.',
      '- bloco_no_roteiro: {"acao":"bloco_no_roteiro","sessao":<número>,"tipo":"paragrafo"|"titulo"|"nota_do_mestre","texto":"..."}: acrescenta um bloco no fim do roteiro (nota_do_mestre só o mestre vê).',
      '- editar_bloco_roteiro: {"acao":"editar_bloco_roteiro","sessao":<número>,"trecho":"parte do texto atual do bloco","novo_texto":"..."}: troca o texto de um bloco que já está no roteiro (título, parágrafo ou nota). Use um trecho que só aquele bloco tem.',
      '- criar_mapa: {"acao":"criar_mapa","sessao":<número>,"nome":"...","grid":<true ou false>,"colunas":30,"linhas":20,"ativar":false}: cria um mapa vazio na sessão; "grid" é obrigatório (true = quadradinhos para medir; false = só a imagem, cheia na tela): se o mestre não disse, pergunte antes (a imagem o mestre envia na aba Mapa); "ativar" mostra para a mesa.',
      '- criar_item: {"acao":"criar_item","nome":"...","categoria":"weapon|armor|gear|consumable|tool|treasure|other","raridade":"...","valor":"...","descricao":"...","visivel_ao_grupo":false} na biblioteca da campanha.',
      '- criar_sessao: {"acao":"criar_sessao","titulo":"..."} (fica não publicada).',
      '- nota_na_sessao: {"acao":"nota_na_sessao","sessao":<número da lista de sessões>,"texto":"..."}: nota privada do mestre no fim do roteiro.',
      '- criar_quadro: {"acao":"criar_quadro","titulo":"...","notas":["...","..."]}: quadro livre do mestre com notas (até 24).',
    );
  }
  if (scope.characterEditable) {
    lines.push(
      '- item_no_personagem (no personagem aberto): {"acao":"item_no_personagem","nome":"...","categoria":"gear","quantidade":1,"descricao":"..."}.',
      '- editar_personagem (no personagem aberto): {"acao":"editar_personagem","nome":"...","aparencia":"...","personalidade":"...","historia":"..."} (mande só os campos que mudam).',
      '- ajustar_recurso (no personagem aberto): {"acao":"ajustar_recurso","recurso":"pv"|"pm"|"dinheiro","operacao":"dano"|"cura"|"gastar"|"receber"|"definir","valor":10} (D&D: "moeda":"gp" etc.).',
      '- habilidade_no_personagem (no personagem aberto): {"acao":"habilidade_no_personagem","tipo":"habilidade"|"poder"|"magia"|"talento","nome":"...","descricao":"..."}.',
    );
  }
  lines.push(
    'Como escolher a ação (pense antes de propor):',
    '1. Identifique O QUE a pessoa quer criar ou mudar e PARA QUEM: o personagem dela (jogador) ou algo da mesa (NPC, vilão, chefe/boss, monstro, inimigo, item, sessão).',
    scope.campaignRole === 'gm'
      ? '2. Personagem de jogador novo → criar_personagem, com o sistema da campanha do contexto. NPC, vilão, chefe/boss, inimigo ou criatura → criar_criatura (NUNCA criar_personagem nem habilidade_no_personagem).'
      : '2. Personagem de jogador novo → criar_personagem, com o sistema da campanha do contexto. NPC, vilão, chefe/boss, inimigo ou criatura são do mestre: só podem ser criados por quem mestra, na página da campanha; não use criar_personagem nem habilidade_no_personagem para isso.',
    '3. habilidade_no_personagem, item_no_personagem, editar_personagem e ajustar_recurso mudam a ficha que está ABERTA na tela; só use quando o pedido for para essa ficha (ex.: "adicione a habilidade X no meu personagem"). Nunca use para montar um personagem ou criatura novos.',
    '4. Use somente as ações listadas acima: as que não estão na lista não funcionam nesta página. Se a ação certa não está disponível (ex.: criar um NPC fora da página de uma campanha que a pessoa mestra), NÃO improvise com outra: diga em uma frase onde ela abre (ex.: "abra a campanha e me peça de novo") e ofereça o conteúdo no texto.',
    '5. Não peça informações desnecessárias: se o pedido já basta, proponha com o que tem e preencha o resto com sugestões coerentes (a pessoa revisa no cartão). Pergunte só o que for indispensável e que você não possa sugerir (no máximo uma pergunta).',
    'Faça exatamente o que a pessoa pediu, com a ação certa. NUNCA troque o pedido por uma anotação: anotação só quando ela pedir uma anotação.',
  );
  return lines.join('\n');
}
