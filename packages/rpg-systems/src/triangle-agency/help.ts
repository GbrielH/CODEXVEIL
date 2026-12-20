/**
 * Ajuda de Triangle Agency para quem nunca jogou: cada opção do ARC e cada Qualidade em uma linha,
 * com palavras nossas (resumo do conceito, não o texto do livro, que fica só no pacote importado).
 * O site e o app usam estes mesmos textos.
 */
import {
  type TRIANGLE_ANOMALIES,
  type TRIANGLE_COMPETENCIES,
  type TRIANGLE_REALITIES,
  type TriangleQuality,
} from './sheet';

export const TRIANGLE_TERMS = {
  arc: 'ARC: as três escolhas que definem o Agente: Anomalia (o poder estranho que mora em você), Realidade (a sua vida fora da Agência) e Competência (o seu cargo na Agência).',
  anomaly:
    'Anomalia: a força sobrenatural ligada a você. Define que tipo de coisa impossível você consegue fazer.',
  reality:
    'Realidade: a vida comum que você tenta manter. Traz relações, obrigações e problemas que puxam você para longe do trabalho.',
  competency:
    'Competência: o seu cargo na Agência. Diz como a empresa espera que você se comporte; agir assim rende Méritos, fugir disso rende Deméritos.',
  quality:
    'Qualidades: os nove jeitos de agir do Agente (Atenção, Empatia…). Cada teste usa uma delas.',
  gq: 'GQ (Garantia de Qualidade): pontos que você põe nas Qualidades. Quanto mais GQ numa Qualidade, mais você consegue mexer no resultado quando usa ela. Na criação são 9, em exatamente 3 Qualidades.',
} as const;

export const triangleAnomalyHelp: Record<(typeof TRIANGLE_ANOMALIES)[number], string> = {
  Sussurro:
    'Mexe com o que as pessoas dizem e ouvem: conversas, segredos, a história que se conta.',
  Catálogo: 'Faz aparecer exatamente o objeto ou a coisa de que alguém precisa, do jeito certo.',
  Drenagem: 'Alimenta-se de desejo e de perda: tira aos poucos, cobra juros, esvazia.',
  Cronometria: 'Brinca com o tempo e a rotina: atrasa, repete, congela ou acelera o momento.',
  Crescimento: 'Transforma a carne: corpos mais fortes, membros a mais, sentidos impossíveis.',
  Arma: 'Existe para encerrar as coisas, rápido e de vez: força direta e destruição.',
  Sonho: 'Confunde o real e o sonhado: pesadelos, ilusões, coisas que talvez nunca existiram.',
  Emaranhado:
    'Trata o espaço como sugestão: atalhos, portas que levam a outro lugar, distâncias que somem.',
  Ausência: 'É o vazio e o sumiço: estar sem ser visto, tirar coisas e pessoas do lugar.',
};

export const triangleRealityHelp: Record<(typeof TRIANGLE_REALITIES)[number], string> = {
  Cuidador: 'Você cuida de alguém frágil que depende de você e vai junto nas missões.',
  Sobrecarregado: 'Você tem outro emprego no mundo comum e vive sem tempo para tudo.',
  Perseguido: 'Algo do seu passado está atrás de você, e um dia vai alcançar.',
  Astro: 'Você é famoso e admirado; o público está sempre olhando.',
  Endividado: 'As contas nunca fecham: dívidas, despesas e gente cobrando.',
  'Recém-Nascido': 'Você acabou de chegar ao mundo moderno e não entende quase nada dele.',
  Romântico: 'Você se apaixona fácil e vive enroscado em romances.',
  Mandachuva:
    'Você comanda um grupo de gente leal (de um clube a uma dinastia) e precisa mantê-lo.',
  Criatura: 'Você não é humano (vampiro, robô, bicho falante…) e tenta viver entre humanos.',
};

export const triangleCompetencyHelp: Record<(typeof TRIANGLE_COMPETENCIES)[number], string> = {
  RP: 'Relações Públicas: explica o inexplicável e acalma quem viu demais.',
  'P&D': 'Pesquisa e Desenvolvimento: testa, descobre e nunca faz a mesma coisa duas vezes.',
  Barista: 'Mantém todo mundo de pé e de bom humor, com café e sorriso.',
  CEO: 'Decide e manda: assume o comando e as escolhas difíceis.',
  Estagiário: 'Faz o trabalho que ninguém quer, de graça, e aprende no caminho.',
  Coveiro: 'Esconde e enterra o que não pode ser visto; conhece os lugares esquecidos.',
  Recepção: 'Cuida das entradas e saídas: quem chega, quem sai e por onde.',
  Atendimento: 'Escuta de verdade: conversa, acolhe e resolve pelo telefone.',
  Palhaço: 'Alivia o peso do mundo com o riso, mesmo nas horas erradas.',
};

export const triangleQualityHelp: Record<TriangleQuality, string> = {
  atencao: 'Perceber detalhes, pistas e o que está fora do lugar.',
  empatia: 'Entender o que alguém sente e criar ligação.',
  presenca: 'Chamar a atenção, impor respeito, ocupar o espaço.',
  duplicidade: 'Mentir, disfarçar e enganar.',
  iniciativa: 'Agir primeiro e reagir rápido ao imprevisto.',
  profissionalismo: 'Seguir o procedimento e manter a compostura sob pressão.',
  dinamismo: 'Esforço físico: correr, pular, lutar, carregar.',
  persistencia: 'Aguentar dor, cansaço e pressão sem ceder.',
  sutileza: 'Passar despercebido e fazer as coisas com discrição.',
};
