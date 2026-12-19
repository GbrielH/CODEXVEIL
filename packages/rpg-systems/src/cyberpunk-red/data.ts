/**
 * Cyberpunk RED: STATs, perícias, papéis e chaves que a ficha usa. Só nomes e ligações entre
 * números; textos, preços e tabelas do livro vêm do pacote importado (`books/pack.ts`).
 */

/** Números da criação de personagem (p. 73-118). */
export const CP_CREATION = {
  skillPoints: 86,
  skillMin: 2,
  skillMax: 6,
  statMin: 2,
  statMax: 8,
  roleRank: 4,
  culturalLanguageLevel: 4,
  /** Dinheiro: 500 no pacote pronto; 2.550 e mais 800 só para moda no Pacote Completo. */
  packageMoney: 500,
  completeMoney: 2550,
  fashionMoney: 800,
} as const;

export const CP_STATS = [
  'int',
  'ref',
  'dex',
  'tech',
  'cool',
  'will',
  'luck',
  'move',
  'body',
  'emp',
] as const;
export type CpStat = (typeof CP_STATS)[number];

/** Nome, sigla e uma frase (nossa) do que cada STAT faz na mesa, para quem está começando. */
export const cpStatLabels: Record<CpStat, { short: string; name: string; hint: string }> = {
  int: {
    short: 'INT',
    name: 'Inteligência',
    hint: 'Raciocínio, memória e atenção. Base de percepção, investigação e conhecimento.',
  },
  ref: {
    short: 'REF',
    name: 'Reflexos',
    hint: 'Tempo de reação e pontaria. Base das armas de fogo e da iniciativa.',
  },
  dex: {
    short: 'DEX',
    name: 'Destreza',
    hint: 'Agilidade e coordenação. Base de esquiva, briga e armas brancas.',
  },
  tech: {
    short: 'TECH',
    name: 'Técnica',
    hint: 'Jeito com máquinas. Base de consertar, fabricar e mexer em cyberware.',
  },
  cool: {
    short: 'COOL',
    name: 'Frieza',
    hint: 'Sangue-frio e presença. Base de convencer, intimidar e manter a pose.',
  },
  will: {
    short: 'WILL',
    name: 'Vontade',
    hint: 'Determinação. Ajuda a aguentar a pressão e entra na conta dos PV.',
  },
  luck: {
    short: 'LUCK',
    name: 'Sorte',
    hint: 'Pontos para gastar e somar em testes; voltam a cada sessão.',
  },
  move: {
    short: 'MOVE',
    name: 'Movimento',
    hint: 'Velocidade: quanto você anda ou corre num turno.',
  },
  body: {
    short: 'BODY',
    name: 'Corpo',
    hint: 'Força e resistência. Entra nos PV e no dano dos golpes desarmados.',
  },
  emp: {
    short: 'EMP',
    name: 'Empatia',
    hint: 'Ligação com as pessoas. Base das perícias sociais; cai com o cyberware (Humanidade).',
  },
};

export const CP_SKILL_GROUPS = [
  'consciencia',
  'corpo',
  'controle',
  'educacao',
  'luta',
  'performance',
  'distancia',
  'social',
  'tecnica',
] as const;
export type CpSkillGroup = (typeof CP_SKILL_GROUPS)[number];
export const cpSkillGroupLabels: Record<CpSkillGroup, string> = {
  consciencia: 'Consciência',
  corpo: 'Corpo',
  controle: 'Controle',
  educacao: 'Educação',
  luta: 'Luta',
  performance: 'Performance',
  distancia: 'Armas à distância',
  social: 'Sociais',
  tecnica: 'Técnicas',
};

export interface CpSkillDefinition {
  key: string;
  label: string;
  stat: CpStat;
  group: CpSkillGroup;
  /** Perícia (x2): custa o dobro. */
  double?: boolean;
  /** Exige especialidade (idioma, lugar, instrumento, ciência, estilo); pode repetir. */
  specialty?: boolean;
  /** Todo personagem tem, com nível mínimo 2. */
  basic?: boolean;
}

const skill = (
  key: string,
  label: string,
  stat: CpStat,
  group: CpSkillGroup,
  flags: Pick<CpSkillDefinition, 'double' | 'specialty' | 'basic'> = {},
): CpSkillDefinition => ({ key, label, stat, group, ...flags });

export const CP_SKILLS: readonly CpSkillDefinition[] = [
  skill('concentration', 'Concentração', 'will', 'consciencia', { basic: true }),
  skill('conceal', 'Esconder/Revelar Objeto', 'int', 'consciencia'),
  skill('lip-reading', 'Leitura Labial', 'int', 'consciencia'),
  skill('perception', 'Percepção', 'int', 'consciencia', { basic: true }),
  skill('tracking', 'Rastrear', 'int', 'consciencia'),
  skill('athletics', 'Atletismo', 'dex', 'corpo', { basic: true }),
  skill('contortionist', 'Contorcionismo', 'dex', 'corpo'),
  skill('dance', 'Dança', 'dex', 'corpo'),
  skill('endurance', 'Resistência', 'will', 'corpo'),
  skill('resist', 'Resistir Tortura/Drogas', 'will', 'corpo'),
  skill('stealth', 'Furtividade', 'dex', 'corpo', { basic: true }),
  skill('drive-land', 'Conduzir Veículo Terrestre', 'ref', 'controle'),
  skill('pilot-air', 'Pilotar Veículo Aéreo', 'ref', 'controle', { double: true }),
  skill('pilot-sea', 'Pilotar Veículo Marítimo', 'ref', 'controle'),
  skill('riding', 'Equitação', 'ref', 'controle'),
  skill('accounting', 'Contabilidade', 'int', 'educacao'),
  skill('animal-handling', 'Afinidade com Animais', 'int', 'educacao'),
  skill('bureaucracy', 'Burocracia', 'int', 'educacao'),
  skill('business', 'Negócios', 'int', 'educacao'),
  skill('composition', 'Composição', 'int', 'educacao'),
  skill('criminology', 'Criminologia', 'int', 'educacao'),
  skill('cryptography', 'Criptografia', 'int', 'educacao'),
  skill('deduction', 'Dedução', 'int', 'educacao'),
  skill('education', 'Educação', 'int', 'educacao', { basic: true }),
  skill('gamble', 'Jogos', 'int', 'educacao'),
  skill('language', 'Linguagem', 'int', 'educacao', { basic: true, specialty: true }),
  skill('library-search', 'Pesquisa Bibliotecária', 'int', 'educacao'),
  skill('local-expert', 'Especialista Local', 'int', 'educacao', { basic: true, specialty: true }),
  skill('science', 'Ciências', 'int', 'educacao', { specialty: true }),
  skill('tactics', 'Táticas', 'int', 'educacao'),
  skill('wilderness-survival', 'Sobrevivência', 'int', 'educacao'),
  skill('brawling', 'Briga', 'dex', 'luta', { basic: true }),
  skill('evasion', 'Evasão', 'dex', 'luta', { basic: true }),
  skill('martial-arts', 'Artes Marciais', 'dex', 'luta', { double: true, specialty: true }),
  skill('melee-weapon', 'Armas Brancas', 'dex', 'luta'),
  skill('acting', 'Atuação', 'cool', 'performance'),
  skill('play-instrument', 'Tocar Instrumento', 'tech', 'performance', { specialty: true }),
  skill('archery', 'Arquearia', 'ref', 'distancia'),
  skill('autofire', 'Disparo Automático', 'ref', 'distancia', { double: true }),
  skill('handgun', 'Armas de uma Mão', 'ref', 'distancia'),
  skill('heavy-weapons', 'Armas Pesadas', 'ref', 'distancia', { double: true }),
  skill('shoulder-arms', 'Armas de Ombro', 'ref', 'distancia'),
  skill('bribery', 'Subornar', 'cool', 'social'),
  skill('conversation', 'Conversação', 'emp', 'social', { basic: true }),
  skill('human-perception', 'Percepção Humana', 'emp', 'social', { basic: true }),
  skill('interrogation', 'Interrogatório', 'cool', 'social'),
  skill('persuasion', 'Persuasão', 'cool', 'social', { basic: true }),
  skill('personal-grooming', 'Cuidados Pessoais', 'cool', 'social'),
  skill('streetwise', 'Malandragem', 'cool', 'social'),
  skill('trading', 'Negociação', 'cool', 'social'),
  skill('wardrobe', 'Guarda-roupa e Estilo', 'cool', 'social'),
  skill('air-vehicle-tech', 'Tecnologia de Aeronaves', 'tech', 'tecnica'),
  skill('basic-tech', 'Tecnologia Básica', 'tech', 'tecnica'),
  skill('cybertech', 'Cybertecnologia', 'tech', 'tecnica'),
  skill('demolitions', 'Demolições', 'tech', 'tecnica', { double: true }),
  skill('electronics-security', 'Eletrônica/Segurança', 'tech', 'tecnica', { double: true }),
  skill('first-aid', 'Primeiros Socorros', 'tech', 'tecnica', { basic: true }),
  skill('forgery', 'Falsificação', 'tech', 'tecnica'),
  skill('land-vehicle-tech', 'Tecnologia de Veículos Terrestres', 'tech', 'tecnica'),
  skill('paint-draw', 'Pintura/Desenho/Escultura', 'tech', 'tecnica'),
  skill('paramedic', 'Paramédico', 'tech', 'tecnica', { double: true }),
  skill('photography', 'Fotografia/Filme', 'tech', 'tecnica'),
  skill('pick-lock', 'Arrombamento', 'tech', 'tecnica'),
  skill('pick-pocket', 'Bater Carteira', 'tech', 'tecnica'),
  skill('sea-vehicle-tech', 'Tecnologia de Veículos Marítimos', 'tech', 'tecnica'),
  skill('weaponstech', 'Tecnologia de Armas', 'tech', 'tecnica'),
];

const skillByKey = new Map(CP_SKILLS.map((item) => [item.key, item]));
export const findCpSkill = (key: string) => skillByKey.get(key);
export const CP_SKILL_KEYS = CP_SKILLS.map((item) => item.key) as [string, ...string[]];

export const CP_ROLES = [
  'rockerboy',
  'solo',
  'netrunner',
  'tech',
  'medtech',
  'media',
  'lawman',
  'exec',
  'fixer',
  'nomad',
] as const;
export type CpRole = (typeof CP_ROLES)[number];

export const cpRoleLabels: Record<CpRole, { name: string; ability: string }> = {
  rockerboy: { name: 'Rockerboy', ability: 'Impacto Carismático' },
  solo: { name: 'Solo', ability: 'Consciência de Combate' },
  netrunner: { name: 'Netrunner', ability: 'Interface' },
  tech: { name: 'Tech', ability: 'Artífice' },
  medtech: { name: 'Medtech', ability: 'Medicina' },
  media: { name: 'Media', ability: 'Credibilidade' },
  lawman: { name: 'Lawman', ability: 'Reforços' },
  exec: { name: 'Exec', ability: 'Trabalho em Equipe' },
  fixer: { name: 'Fixer', ability: 'Operador' },
  nomad: { name: 'Nômade', ability: 'Moto' },
};

/** Métodos de criação do livro. */
export const CP_METHODS = ['rato', 'edgerunner', 'completo'] as const;
export type CpMethod = (typeof CP_METHODS)[number];
export const cpMethodLabels: Record<CpMethod, { name: string; summary: string }> = {
  rato: {
    name: 'Rato de Rua',
    summary: 'O mais rápido: um modelo pronto de STATs, perícias e pacote inicial do papel.',
  },
  edgerunner: {
    name: 'Edgerunner',
    summary:
      'Os STATs saem do modelo do papel (um sorteio por STAT), e você distribui os pontos nas perícias.',
  },
  completo: {
    name: 'Pacote Completo',
    summary:
      'Você reparte pontos entre STATs e perícias e compra cada arma, item e implante com o dinheiro inicial.',
  },
};

/** Consciência de Combate: onde o Solo distribui o posto. */
export const CP_SOLO_OPTIONS = [
  'deflection',
  'fumble',
  'initiative',
  'precision',
  'weakness',
  'threat',
] as const;
export type CpSoloOption = (typeof CP_SOLO_OPTIONS)[number];
export const cpSoloLabels: Record<CpSoloOption, { name: string; effect: string; steps: number[] }> =
  {
    deflection: {
      name: 'Deflexão de dano',
      effect: 'Reduz o primeiro dano da rodada',
      steps: [0, 2, 4, 6, 8, 10],
    },
    fumble: {
      name: 'Recuperação de falhas',
      effect: 'Ignora a falha crítica nos ataques',
      steps: [0, 4],
    },
    initiative: {
      name: 'Reação de iniciativa',
      effect: 'Soma na Iniciativa',
      steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    },
    precision: {
      name: 'Ataque de precisão',
      effect: 'Soma nos ataques',
      steps: [0, 3, 6, 9],
    },
    weakness: {
      name: 'Ponto fraco',
      effect: 'Soma no primeiro dano da rodada, antes da armadura',
      steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    },
    threat: {
      name: 'Detecção de ameaça',
      effect: 'Soma em Percepção',
      steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    },
  };

/** Especialidades do Artífice (Tech, 2 pontos por posto) e da Medicina (Medtech, 1 por posto). */
export const CP_TECH_OPTIONS = ['field', 'upgrade', 'fabrication', 'invention'] as const;
export const CP_MEDTECH_OPTIONS = ['surgery', 'pharmaceuticals', 'cryosystems'] as const;
export const cpSpecialtyLabels: Record<
  (typeof CP_TECH_OPTIONS)[number] | (typeof CP_MEDTECH_OPTIONS)[number],
  string
> = {
  field: 'Perícia de campo',
  upgrade: 'Upgrade',
  fabrication: 'Fabricação',
  invention: 'Invenção',
  surgery: 'Cirurgia',
  pharmaceuticals: 'Fármacos',
  cryosystems: 'Criosistemas',
};

/** Ações da Interface (rolagem Interface + 1d10). */
export const CP_NET_ACTIONS = [
  'Backdoor',
  'Cloak',
  'Control',
  'Eye-Dee',
  'Pathfinder',
  'Scanner',
  'Slide',
  'Virus',
  'Zap',
] as const;

/** Programas que somam 2 numa ação da Interface enquanto ativados (chave do pacote → ação). */
export const CP_BOOSTERS: Readonly<Record<string, (typeof CP_NET_ACTIONS)[number]>> = {
  eraser: 'Cloak',
  'see-ya': 'Pathfinder',
  worm: 'Backdoor',
};

export const CP_DIFFICULTIES = [
  { dv: 9, label: 'Simples' },
  { dv: 13, label: 'Rotineira' },
  { dv: 15, label: 'Difícil' },
  { dv: 17, label: 'Profissional' },
  { dv: 21, label: 'Heroica' },
  { dv: 24, label: 'Incrível' },
  { dv: 29, label: 'Lendária' },
] as const;

export const CP_CYBERWARE_GROUPS = [
  'fashionware',
  'neuralware',
  'cyberoptics',
  'cyberaudio',
  'internal',
  'external',
  'cyberlimbs',
  'borgware',
] as const;
export type CpCyberwareGroup = (typeof CP_CYBERWARE_GROUPS)[number];
export const cpCyberwareGroupLabels: Record<CpCyberwareGroup, string> = {
  fashionware: 'Fashionware',
  neuralware: 'Neuralware',
  cyberoptics: 'Cyberóptica',
  cyberaudio: 'Cyberáudio',
  internal: 'Interno',
  external: 'Externo',
  cyberlimbs: 'Cybermembros',
  borgware: 'Borgware',
};
/** Grupos com limite de peças no corpo inteiro. */
export const CP_BODY_SLOT_GROUPS: readonly CpCyberwareGroup[] = [
  'fashionware',
  'internal',
  'external',
];
export const CP_BODY_SLOTS = 7;

export const CP_GEAR_TYPES = [
  'weapon',
  'armor',
  'ammo',
  'attachment',
  'gear',
  'fashion',
  'hardware',
  'service',
  'lifestyle',
  'housing',
  'vehicle',
] as const;
export type CpGearType = (typeof CP_GEAR_TYPES)[number];
export const cpGearTypeLabels: Record<CpGearType, string> = {
  weapon: 'Armas',
  armor: 'Armaduras',
  ammo: 'Munição',
  attachment: 'Acessórios de arma',
  gear: 'Equipamento',
  fashion: 'Roupas',
  hardware: 'Hardware de cyberdeck',
  service: 'Serviços',
  lifestyle: 'Estilo de vida',
  housing: 'Moradia',
  vehicle: 'Veículos',
};
