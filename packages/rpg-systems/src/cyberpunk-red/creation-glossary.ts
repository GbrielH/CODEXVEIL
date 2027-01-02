import type { CpBook } from './books/pack';
import {
  CP_CALIBERS,
  CP_DECK_ITEM,
  CP_DECKS,
  buildCpCatalog,
  programPurchaseWarnings,
  purchaseDetail,
  type CpCartLine,
  type CpCatalogItem,
} from './creation';
import { findCpSkill } from './data';
import { CP_CHROME_EFFECTS } from './effects';
import { vehicleRoomRule, vehicleShopFacts } from './help';
import { installNote, type CpChromeCheck } from './market';
import type { CpQuality, CyberpunkSheet } from './sheet';

/** Explicações só para exibição. O nome original continua na ficha e na busca. */
export const CP_CREATION_GLOSSARY: Readonly<Record<string, string>> = {
  Edgerunner: 'mercenário de rua',
  Edgerunners: 'mercenários de rua',
  'Night City': 'cidade onde se passa o jogo',
  Lifepath: 'história de vida',
  Background: 'origem',
  Rockerboy: 'artista rebelde',
  Rockerboys: 'artistas rebeldes',
  Solo: 'combatente profissional',
  Solos: 'combatentes profissionais',
  Netrunner: 'especialista em invadir redes',
  Netrunners: 'especialistas em invadir redes',
  Tech: 'inventor e mecânico',
  Techs: 'inventores e mecânicos',
  Medtech: 'médico de rua',
  Medtechs: 'médicos de rua',
  Media: 'jornalista ou influenciador',
  Medias: 'jornalistas ou influenciadores',
  Lawman: 'agente da lei',
  Lawmen: 'agentes da lei',
  Exec: 'executivo de uma empresa',
  Execs: 'executivos de empresas',
  Fixer: 'intermediário de negócios',
  Fixers: 'intermediários de negócios',
  Nomad: 'nômade',
  Nomads: 'nômades',
  Upgrade: 'melhoria',
  Interface: 'habilidade de agir na rede',
  Rank: 'posto',
  Ranks: 'postos',
  GM: 'mestre',
  NPC: 'personagem do mestre',
  STAT: 'atributo',
  STATs: 'atributos',
  INT: 'Inteligência',
  REF: 'Reflexos',
  DEX: 'Destreza',
  COOL: 'Frieza',
  WILL: 'Vontade',
  LUCK: 'Sorte',
  MOVE: 'Movimento',
  BODY: 'Corpo',
  DV: 'dificuldade do teste',
  HP: 'pontos de vida',
  SP: 'proteção da armadura',
  SDP: 'resistência do veículo',
  ROF: 'ataques por ação',
  ATK: 'ataque',
  REZ: 'resistência do programa',
  NET: 'rede virtual',
  Netrun: 'invasão de uma rede',
  'Black ICE': 'defesa automática perigosa da rede',
  ICE: 'defesa da rede',
  Booster: 'programa que melhora seus testes',
  Backdoor: 'abrir uma senha',
  Cloak: 'esconder rastros na rede',
  Cloack: 'esconder rastros na rede',
  Pathfinder: 'mapear a rede',
  Scanner: 'aparelho de leitura',
  Eraser: 'apaga rastros na rede',
  'See Ya': 'ajuda a mapear a rede',
  'Speedy Gonzalvez': 'aumenta a velocidade na rede',
  'Speedy Gonzalves': 'aumenta a velocidade na rede',
  Worm: 'ajuda a quebrar senhas',
  Armor: 'armadura contra dano cerebral',
  Flak: 'proteção contra ataques',
  Shield: 'escudo contra dano cerebral',
  Banhammer: 'martelo contra programas',
  Sword: 'espada contra defesas da rede',
  DeckKRASH: 'força o rival a sair da rede',
  Hellbolt: 'ataque que pode incendiar o aparelho rival',
  Nervescrub: 'atrapalha os reflexos e o raciocínio do rival',
  'Poison Flatline': 'destrói um programa do rival',
  Superglue: 'prende o rival na rede',
  Vrizzbolt: 'causa dano e tira uma ação do rival',
  Asp: 'víbora digital',
  Giant: 'gigante digital',
  Hellhound: 'cão de guarda digital',
  Kraken: 'monstro marinho digital',
  Liche: 'morto-vivo digital',
  Raven: 'corvo digital',
  Scorpion: 'escorpião digital',
  Skunk: 'gambá digital',
  Wisp: 'luz fantasma digital',
  Dragon: 'dragão digital',
  Killer: 'caçador de programas',
  Sabertooth: 'dente-de-sabre digital',
  Cyberdeck: 'computador de invasão de redes',
  Cyberdecks: 'computadores de invasão de redes',
  Deck: 'computador de invasão',
  Hardware: 'peças do computador',
  Software: 'programas',
  Slot: 'espaço para instalar uma peça ou programa',
  Slots: 'espaços para instalar peças ou programas',
  'Backup Drive': 'unidade de cópia de segurança',
  'DNA Lock': 'trava biométrica',
  'Hardened Circuitry': 'circuitos protegidos contra pulsos elétricos',
  'Insulated Wiring': 'fiação protegida contra fogo',
  'KRASH Barrier': 'proteção contra desconexão forçada',
  'Range Upgrade': 'aumento do alcance da conexão',
  Kibble: 'ração barata para pessoas',
  'Generic Prepak': 'refeições prontas simples',
  'Good Prepak': 'refeições prontas de boa qualidade',
  'Fresh Food': 'comida fresca de verdade',
  'Living on The Street in a Vehicle': 'morar na rua dentro de um veículo',
  'Living on The Street': 'morar na rua',
  'Cube Hotel': 'hotel com quartos minúsculos',
  'Cargo Container': 'contêiner adaptado para morar',
  'Studio Apartment': 'apartamento de um cômodo',
  'Two-Bedroom Apartment': 'apartamento de dois quartos',
  'Corporate Conapt': 'apartamento da empresa',
  'Upscale Conapt': 'apartamento de alto padrão',
  'Luxury Penthouse': 'cobertura de luxo',
  'Corporate Beaverville House': 'casa em bairro corporativo',
  'Corporate Beaverville McMansion': 'mansão em bairro corporativo',
  Conapt: 'apartamento',
  Beaverville: 'bairro de funcionários de empresas',
  Cyberware: 'implantes tecnológicos',
  Fashionware: 'implantes de aparência',
  Neuralware: 'implantes ligados ao sistema nervoso',
  Borgware: 'implantes de grande porte',
  Speedware: 'implante que acelera os reflexos',
  Cyberóptica: 'implantes dos olhos',
  Cyberópticos: 'implantes dos olhos',
  Cyberáudio: 'implantes de audição',
  Cyberaudio: 'implantes de audição',
  Cybermembros: 'braços e pernas artificiais',
  Cybermembro: 'braço ou perna artificial',
  Cyberolho: 'olho artificial',
  Cyberolhos: 'olhos artificiais',
  Cybereye: 'olho artificial',
  Cyberarm: 'braço artificial',
  Cyberbraço: 'braço artificial',
  Cyberbraços: 'braços artificiais',
  Cyberperna: 'perna artificial',
  Cyberpernas: 'pernas artificiais',
  Cyberdedo: 'dedo artificial',
  Cybervíbora: 'arma escondida na garganta',
  Cybertecnologia: 'manutenção de implantes',
  Cybertech: 'manutenção de implantes',
  Cyberpsicose: 'perda de controle ligada aos implantes',
  Chipware: 'chips que se encaixam no corpo',
  'Link Neural': 'conexão entre o cérebro e os implantes',
  'Plugs de Interface': 'conectores para ligar o corpo a máquinas',
  'Plugues de Interface': 'conectores para ligar o corpo a máquinas',
  'Plug de Interface': 'conector para ligar o corpo a máquinas',
  'Link de Arma Inteligente': 'conexão da arma com os implantes',
  Link: 'conexão',
  Plug: 'conector',
  Plugs: 'conectores',
  'Display Chyron': 'tela no campo de visão',
  Dartgun: 'lançador de dardos',
  Virtuality: 'visão da rede sobre o mundo real',
  'Radio Scanner/Music Player': 'rádio que busca frequências e toca música',
  'Rádio Scanner/Music Player': 'rádio que busca frequências e toca música',
  'Radio Scanner': 'buscador de frequências de rádio',
  'Music Player': 'tocador de música',
  'Chemical Analyzer': 'analisador químico',
  "Slice'N Dice": 'fio cortante escondido na mão',
  Wolvers: 'garras retráteis',
  'Frame Linear': 'estrutura que reforça o esqueleto',
  Realskinn: 'pele artificial de aparência natural',
  'Midnight Lady': 'implante íntimo',
  'Mr. Studd': 'implante íntimo',
  Medscanner: 'aparelho de diagnóstico médico',
  Techscanner: 'aparelho de diagnóstico de máquinas',
  Techtool: 'ferramenta multifunção',
  Techcabelo: 'cabelo artificial ajustável',
  Kerenzikov: 'acelerador permanente de reflexos',
  Sandevistan: 'acelerador temporário de reflexos',
  AudioVox: 'modificador de voz',
  Biomonitor: 'monitor dos sinais vitais',
  Airhypo: 'injetor de medicamentos',
  MRE: 'refeição pronta que se aquece sozinha',
  Braindance: 'gravação de sensações e lembranças',
  Smartphone: 'celular inteligente',
  Laptop: 'computador portátil',
  Desktop: 'computador de mesa',
  Camping: 'acampamento',
  'Ásia Pop': 'moda pop asiática',
  'Asia Pop': 'moda pop asiática',
  'Flash Urbano': 'moda chamativa das ruas',
  SMG: 'submetralhadora',
  Sniper: 'atirador de precisão',
  Battleglove: 'manopla de combate',
  'Constitution Arms Hurricane Assault Weapon': 'espingarda de disparo rápido',
  'Kendachi Mono-Three': 'espada de fio ultrafino',
  'Malorian Arms 3516': 'pistola de alto poder',
  'Militech "Cowboy" U-56': 'lançador rápido de granadas',
  'Rhinemetall EMG-86 Railgun': 'rifle eletromagnético',
  Railgun: 'arma eletromagnética',
  Shrieker: 'arma de ataque sonoro',
  'Tsunami Arms Helix': 'arma de disparo automático',
  Flashbang: 'granada de luz e som',
  Arrows: 'flechas',
  Tomahawk: 'machadinha',
  Baseball: 'beisebol',
  Kevlar: 'fibra resistente a tiros',
  Metalgear: 'armadura metálica pesada',
  Armorjack: 'jaqueta blindada',
  Superbike: 'moto esportiva de alto desempenho',
  'Compact Groundcar': 'carro compacto',
  'High Performance Groundcar': 'carro de alto desempenho',
  'Super Groundcar': 'supercarro',
  Jetski: 'moto aquática',
  Aerodyne: 'veículo voador de pouso vertical',
  Aerozep: 'dirigível de carga',
  CHOOH: 'combustível dos veículos',
  MPH: 'milhas por hora',
  KPH: 'quilômetros por hora',
  'Data Pool': 'rede local de informações',
  'Trauma Team': 'equipe privada de resgate médico',
  Ripperdoc: 'cirurgião de implantes',
  'Black Ops': 'operações secretas',
  'Black Project': 'projeto secreto',
  'Black Hat': 'invasor de redes criminoso',
  'Hard Knocks': 'aprendizado nas dificuldades da vida',
  Freelance: 'trabalho por conta própria',
  Freelancer: 'profissional autônomo',
  Freelancers: 'profissionais autônomos',
  BoosterGanger: 'membro de gangue com implantes',
  Boostergangs: 'gangues com implantes',
  Gangers: 'membros de gangue',
  Gogang: 'gangue de estrada',
  Choomba: 'amigo de confiança',
  Blogger: 'autor de um blog',
  Screamsheets: 'jornais digitais de rua',
  Procurement: 'compras e suprimentos',
  Manufacturing: 'fabricação',
  'Research and Development': 'pesquisa e desenvolvimento',
  'Human Resources': 'recursos humanos',
  'Public Affairs/Publicity/Advertising': 'relações públicas e publicidade',
  'Mergers and Acquisitions': 'fusões e compras de empresas',
  Ethics: 'ética',
  Backup: 'cópia de segurança',
  Cryopump: 'bolsa de estabilização por frio',
  Cryopumps: 'bolsas de estabilização por frio',
  Cryotank: 'tanque de recuperação por frio',
  Cryotanks: 'tanques de recuperação por frio',
  'Death Save': 'teste contra a morte',
  'Local Rockerboys or Medias who use you to get them gigs or contacts':
    'artistas e jornalistas locais que pedem trabalhos ou contatos',
  'Local gangers who also protect your work area or home':
    'membros de gangues que protegem sua casa ou seu trabalho',
  'Corporate Execs who use you for "black project" procurement work':
    'executivos que pedem compras para projetos secretos',
  'Local Solos or other combat types who use you to get them jobs or contacts':
    'combatentes locais que procuram trabalhos ou contatos',
  'Local Nomads and Fixers who use you to set up transactions or deals':
    'nômades e intermediários que pedem ajuda para negociar',
  'Local politicos or Execs who depend on you for finding out information':
    'políticos e executivos que dependem de você para conseguir informações',
};

const terms = Object.keys(CP_CREATION_GLOSSARY).sort((a, b) => b.length - a.length);
const explanations = new Map(
  terms.map((term) => [term.toLowerCase(), CP_CREATION_GLOSSARY[term]!]),
);
const escapePattern = (term: string) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = 'a-zA-ZÀ-ÖØ-öø-ÿ0-9_';
const termPattern = new RegExp(
  `(^|[^${word}])(${terms.map(escapePattern).join('|')})(?![${word}])`,
  'gi',
);

/** Explica cada termo uma vez por trecho, sem alterar palavras maiores. */
export function cpExplain(value: string | undefined | null): string {
  if (!value) return '';
  const seen = new Set<string>();
  return value.replace(
    termPattern,
    (match: string, before: string, term: string, offset: number) => {
      const key = term.toLowerCase();
      const explanation = explanations.get(key);
      if (!explanation || seen.has(key)) return match;
      // Evita confundir palavras comuns em português com nomes de papéis.
      if (term === 'solo' || term === 'media' || term === 'net') return match;
      if (term === 'TECH') return `${before}${term} (Técnica)`;
      seen.add(key);
      const rest = value.slice(offset + match.length);
      return rest.startsWith(` (${explanation})`) ? match : `${before}${term} (${explanation})`;
    },
  );
}

/** Uma explicação separada para não alterar o conteúdo de campos editáveis. */
export function cpCreationHint(value: string): string {
  const expanded = cpExplain(value);
  return expanded === value ? '' : expanded;
}

type ItemCopy = readonly [benefit: string, restriction?: string];

const itemCopy: Readonly<Record<string, ItemCopy>> = {
  'weapon-arco-bestas': ['Dispara flechas.'],
  'weapon-battleglove': ['Manopla com três espaços para opções de braço ou dedo artificial.'],
  'weapon-constitution-arms-hurricane-assault-weapon': [
    'Espingarda com dois disparos por ação.',
    'Exige Corpo 11 ou mais.',
  ],
  'weapon-pistola-de-ar': ['Dispara bolas de tinta ou ácido.'],
  'weapon-pistola-de-dardos': ['Dispara dardos especiais.', 'Precisa de dardos não básicos.'],
  'weapon-lanca-chamas': ['Dispara cartuchos incendiários.', 'Exige a perícia Armas Pesadas.'],
  'weapon-kendachi-mono-three': ['Ignora armaduras com proteção abaixo de 11.'],
  'weapon-malorian-arms-3516': ['Pistola de alto poder.'],
  'weapon-micro-ondas': ['Pode desligar implantes e eletrônicos que o alvo carrega.'],
  'weapon-lancador-de-granadas-militech-cowboy-u-56': [
    'Lança duas granadas por ação.',
    'Exige Corpo 11 ou mais.',
  ],
  'weapon-rhinemetall-emg-86-railgun': [
    'Ignora armaduras com proteção abaixo de 11.',
    'Exige Corpo 11 ou mais e a perícia Armas Pesadas.',
  ],
  'weapon-shrieker': ['Pode causar uma lesão crítica no ouvido.'],
  'weapon-bastao-de-choque': ['Golpe elétrico menos letal.'],
  'weapon-arma-de-choque': ['Disparo elétrico menos letal.'],
  'weapon-tsunami-arms-helix': [
    'Disparo automático de alto poder.',
    'Só dispara no automático e exige Corpo 11 ou mais.',
  ],
  'ammo-municao-basica': ['Munição comum para a arma do calibre escolhido.'],
  'ammo-municao-anti-blindagem': [
    'Reduz a proteção atingida em 2 em vez de 1.',
    'Não serve para cartuchos de espingarda.',
  ],
  'ammo-municao-biotoxina': [
    'Pode causar 3d6 de dano direto se o alvo falhar na resistência.',
    'Só para flechas e granadas. Substitui o dano normal e não desgasta armadura.',
  ],
  'ammo-municao-emp': [
    'Pode desligar dois implantes ou eletrônicos do alvo por um minuto.',
    'Só para granadas. Não causa o dano normal do ataque.',
  ],
  'ammo-municao-expansiva': [
    'Pode causar uma segunda lesão crítica ao deixar um objeto preso no alvo.',
    'Só para flechas, balas e balotes.',
  ],
  'ammo-municao-flashbang': ['Clarão e estrondo para desorientar o alvo.', 'Só para granadas.'],
  'ammo-municao-incendiaria': [
    'Pode incendiar o alvo ao atravessar a armadura.',
    'Só para flechas, balas, granadas e cartuchos de espingarda.',
  ],
  'ammo-municao-venenosa': [
    'Pode causar 2d6 de dano direto se o alvo falhar na resistência.',
    'Só para flechas e granadas. Substitui o dano normal e não desgasta armadura.',
  ],
  'ammo-municao-de-borracha': [
    'Ajuda a derrubar o alvo sem matá-lo.',
    'Só para flechas, balas e balotes. Não causa lesão crítica nem desgasta armadura.',
  ],
  'ammo-municao-para-dormir': [
    'Pode fazer o alvo dormir.',
    'Precisa de munição compatível com o efeito sonífero.',
  ],
  'ammo-municao-inteligente': [
    'Pode tentar acertar de novo quando um tiro único erra por pouco.',
    'Só para flechas, balas e mísseis. Exige o implante de mira compatível.',
  ],
  'ammo-municao-de-fumaca': [
    'Cria uma cortina de fumaça durante um minuto.',
    'Só para granadas. A fumaça também atrapalha a sua visão.',
  ],
  'ammo-municao-de-gas-lacrimogeneo': [
    'Pode prejudicar a visão do alvo por um minuto.',
    'Só para granadas. Não causa dano normal e não afeta olhos artificiais.',
  ],
  'attachment-baioneta': [
    'Permite usar a arma como uma lâmina leve.',
    'Só em armas de ombro não exóticas. A arma deixa de poder ser escondida.',
  ],
  'attachment-carregador-tambor': [
    'Aumenta a quantidade de disparos antes de recarregar.',
    'Não serve em arcos, bestas ou armas exóticas. Só cabe um carregador. Não dá para esconder a arma.',
  ],
  'attachment-carregador-estendido': [
    'Aumenta a capacidade do carregador.',
    'Não serve em arcos, bestas ou armas exóticas. Só cabe um carregador. Não dá para esconder a arma.',
  ],
  'attachment-lanca-granadas-de-cano-curto': [
    'Acrescenta um disparo de granada.',
    'Só em armas de ombro não exóticas. Ocupa dois espaços, exige duas mãos e impede esconder a arma.',
  ],
  'attachment-espingarda-de-cano-curto': [
    'Acrescenta uma espingarda com dois disparos.',
    'Só em armas de ombro não exóticas. Ocupa dois espaços, exige duas mãos e impede esconder a arma.',
  ],
  'attachment-link-de-arma-inteligente': [
    'Dá +1 nos ataques com a arma conectada.',
    'Ocupa dois espaços. Exige arma à distância não exótica e conexão neural compatível.',
  ],
  'attachment-luneta-de-visao-noturna-por-infravermelhos': [
    'Ajuda a enxergar e atirar no escuro, na fumaça ou na neblina.',
    'Só em armas à distância não exóticas.',
  ],
  'attachment-luneta-de-mira-telescopica': [
    'Amplia a visão e dá +1 em tiros únicos ou mirados a partir de 51 metros.',
    'Só em armas à distância não exóticas. O bônus não se soma ao do implante óptico.',
  ],
  'hardware-traje-corporal': [
    'Proteção 11 para corpo e cabeça e um espaço extra para peças do computador.',
    'O espaço extra não aceita programas.',
  ],
  'hardware-backup-drive': ['Guarda uma cópia de segurança dos programas.'],
  'hardware-dna-lock': ['Protege o acesso ao computador com uma trava biométrica.'],
  'hardware-hardened-circuitry': ['Protege o computador de pulsos eletromagnéticos.'],
  'hardware-insulated-wiring': ['Evita incêndios causados por programas no computador.'],
  'hardware-krash-barrier': ['Impede que programas forcem sua saída da rede.'],
  'hardware-range-upgrade': ['Permite conectar a até 8 metros do ponto de acesso.'],
  eraser: ['Dá +2 para esconder seus rastros na rede enquanto estiver ligado.'],
  'see-ya': ['Dá +2 para mapear a rede enquanto estiver ligado.'],
  'speedy-gonzalvez': ['Dá +2 na velocidade dentro da rede enquanto estiver ligado.'],
  worm: ['Dá +2 para quebrar senhas enquanto estiver ligado.'],
  armor: [
    'Reduz em 4 o dano cerebral recebido enquanto estiver ligado.',
    'Só uma cópia ativa por vez. Cada cópia funciona uma vez por invasão.',
  ],
  flak: [
    'Zera o ataque de programas ofensivos comuns contra você.',
    'Não protege contra Black ICE. Só uma cópia ativa por vez e um uso por invasão.',
  ],
  shield: [
    'Bloqueia o primeiro dano cerebral de um programa comum.',
    'Desliga depois de bloquear. Só uma cópia ativa por vez e um uso por invasão.',
  ],
  banhammer: ['Causa 3d6 contra programas comuns ou 2d6 contra Black ICE.'],
  sword: ['Causa 3d6 contra Black ICE ou 2d6 contra programas comuns.'],
  deckkrash: ['Força o rival a sair da rede sem proteção.'],
  hellbolt: ['Causa 2d6 de dano cerebral e pode incendiar o computador rival.'],
  nervescrub: ['Reduz a Inteligência, os Reflexos e a Destreza do rival por uma hora.'],
  'poison-flatline': ['Destrói um programa comum aleatório do computador rival.'],
  superglue: [
    'Impede o rival de avançar ou sair com segurança por 1d6 rodadas.',
    'Cada cópia funciona uma vez por invasão.',
  ],
  vrizzbolt: ['Causa 1d6 de dano cerebral e pode tirar uma ação do rival no próximo turno.'],
};

const privateText = /humanidade|humanity|perda de empatia|\bHL\b/i;

/** Não repassa valores de Humanidade nem referências a páginas nas descrições da loja. */
function publicSentences(text: string): string[] {
  return text
    .split(/(?:[.!?]\s+|\n+|•\s*)/)
    .map((part) => part.trim())
    .filter(
      (part) =>
        part &&
        !privateText.test(part) &&
        !/^(?:custo\s*:|veja\b|ver (?:página|pg)|para mais informa|a nova economia)/i.test(part),
    )
    .map((part) =>
      part
        .replace(/\s*\(?veja (?:no livro|página|pg\.?).*$/i, '')
        .replace(/\bw\//g, 'com')
        .replace(/\b(?:m\/\s*yds?)\b/gi, 'm')
        .trim(),
    )
    .filter(Boolean);
}

const restriction =
  /^(?:exige|requer|precisa|necessári|apenas|somente|só |não pode|não serve|não aceita|não cabe|não acumula|ocupa|deve|penalidade|mínimo|restriç)|\b(?:exige|requer|precisa de|precisam de|deve ser|devem ser|não pode ser|não podem ser|não se soma|não acumula|ocupa \d|leva \d+ opções|penalidade de -|usad[ao] uma vez|período de arrefecimento)\b/i;

function copyFor(item: CpCatalogItem): ItemCopy {
  const known = Object.hasOwn(itemCopy, item.key) ? itemCopy[item.key] : undefined;
  if (known) return known;
  if (item.key === CP_DECK_ITEM) return ['Permite instalar programas e entrar em redes.'];
  if (item.group === 'vehicle') return ['Transporte para você e seus passageiros.'];
  if (item.group === 'fashion') return [`Peça de roupa do estilo ${item.facts || item.name}.`];
  if (item.group === 'armor') return ['Ajuda a absorver o dano dos ataques.'];
  const parts = publicSentences(item.text);
  const effect =
    item.kind === 'cp_cyberware' && Object.hasOwn(CP_CHROME_EFFECTS, item.key)
      ? CP_CHROME_EFFECTS[item.key]?.text
      : '';
  const benefits = parts.filter((part) => !restriction.test(part));
  const limits = parts.filter((part) => restriction.test(part));
  const benefit = effect || benefits.join('. ') || item.name;
  return [benefit, limits.join('. ')];
}

export function cpCatalogDescription(item: CpCatalogItem): string {
  const [benefit, loss] = copyFor(item);
  return cpExplain([benefit, loss].filter(Boolean).join(' '));
}

const spaces = (count: number) => `${count} ${count === 1 ? 'espaço' : 'espaços'}`;

/** Rótulos curtos no seletor. A capacidade aparece abaixo do campo. */
export function cpDeckPicker(quality: string | undefined) {
  const model = CP_DECKS.find((entry) => entry.quality === quality) ?? CP_DECKS[0];
  return {
    options: CP_DECKS.map(({ quality: value, label }) => ({ value, label })),
    hint: `${model.slots} slots (espaços para instalar programas e peças).`,
  };
}

export interface CpPurchasePreview {
  gain: string;
  loss: string;
  message: string;
}

/** Resumo público da compra. Os dados privados do cromo nunca entram nos textos. */
export function cpPurchasePreview(
  book: CpBook,
  sheet: CyberpunkSheet,
  line: CpCartLine,
  check: CpChromeCheck | null = null,
  quality: CpQuality = 'padrao',
): CpPurchasePreview {
  const gain = new Set<string>();
  const loss = new Set<string>();
  const add = (target: Set<string>, text: string | null | undefined) => {
    const value = text?.trim();
    if (value && !privateText.test(value)) target.add(value);
  };
  const item = buildCpCatalog(book).find(
    (entry) => entry.key === line.key && entry.kind === line.kind,
  );
  const medical = line.kind === 'cp_cyberware' && line.grade === 'medica';
  const gear =
    line.kind === 'cp_gear' ? book.gear.find((entry) => entry.key === line.key) : undefined;
  const chrome =
    line.kind === 'cp_cyberware'
      ? book.cyberware.find((entry) => entry.key === line.key)
      : undefined;
  const program =
    line.kind === 'cp_program' ? book.programs.find((entry) => entry.key === line.key) : undefined;

  if (medical) {
    gain.add('Prótese que devolve a função da parte perdida, incluída no tratamento.');
    loss.add('Não aceita armas nem outras opções e não aumenta a força do soco.');
  } else if (item) {
    const [benefit, limit] = copyFor(item);
    add(gain, /^$|[.!?]$/.test(benefit.trim()) ? benefit : `${benefit.trim()}.`);
    add(loss, limit);
  } else {
    loss.add('Este item não está disponível no catálogo atual.');
  }

  if (line.quantity > 1) gain.add(`Quantidade na compra: ${line.quantity}.`);
  const choice = purchaseDetail(book, line);
  const chosen = choice?.options.find((option) => option.value === line.detail);
  if (choice && chosen && gear?.key !== CP_DECK_ITEM) {
    add(gain, `${choice.label}: ${chosen.label}.`);
  }

  const weapon = gear?.data.weapon ?? (medical ? undefined : chrome?.data.weapon);
  if (weapon) {
    const skill = findCpSkill(weapon.skill)?.label;
    gain.add(
      `Dano ${weapon.damage}. Até ${weapon.rof} ${weapon.rof === 1 ? 'ataque' : 'ataques'} por ação.`,
    );
    if (skill) gain.add(`Usa ${skill}.`);
    if (weapon.magazine) gain.add(`Capacidade de ${weapon.magazine} disparos.`);
    if (weapon.ammo) gain.add(`Munição de ${weapon.ammo}.`);
    if (weapon.autofire) gain.add(`Disparo automático ×${weapon.autofire}.`);
    if (weapon.suppressive) gain.add('Permite fogo supressivo.');
    if (weapon.hands === 2) loss.add('Exige duas mãos.');
    else gain.add('Pode usar com uma mão.');
    if (weapon.conceal) gain.add('Pode esconder sob a roupa.');
    else loss.add('Não pode esconder sob a roupa.');
    if (gear && quality === 'excelente') gain.add('Qualidade excelente dá +1 nos ataques.');
    if (gear && quality === 'ruim') loss.add('Pode travar ao tirar 1 natural no ataque.');
  }
  if (gear?.data.exotic) {
    loss.add('Arma exótica. Não aceita acessórios nem munição especial, salvo exceção da arma.');
  }

  const armor = gear?.data.armor;
  if (armor) {
    const slot = armor.hp
      ? 'shield'
      : line.detail === 'body' || line.detail === 'head'
        ? line.detail
        : sheet.armor.body
          ? 'head'
          : 'body';
    const current = sheet.armor[slot];
    gain.add(armor.hp ? `Escudo com ${armor.hp} pontos de vida.` : `Proteção ${armor.sp}.`);
    if (current) {
      loss.add(`Você já usa ${current.name}. A nova peça fica no inventário.`);
    } else {
      gain.add(armor.hp ? 'O escudo será equipado.' : 'A peça será vestida.');
    }
    if (armor.penalty) {
      const other = slot === 'head' ? sheet.armor.body : sheet.armor.head;
      const before = other?.penalty ?? 0;
      const extra = Math.max(0, armor.penalty - before);
      loss.add(`Ao vestir, −${armor.penalty} em Reflexos, Destreza e Movimento.`);
      if (!current && before) {
        loss.add(
          extra
            ? `Com a outra peça, a redução aumenta em ${extra}.`
            : 'A outra peça já causa essa redução ou uma maior. As duas não se somam.',
        );
      }
    }
    if (armor.hp) loss.add('Ocupa uma mão enquanto estiver em uso.');
  }

  if (gear?.data.type === 'ammo') {
    const caliber = CP_CALIBERS.find((entry) => entry.name === line.detail);
    const quantity = (caliber?.lot ?? 1) * line.quantity;
    gain.add(`${quantity} ${quantity === 1 ? 'unidade' : 'unidades'} de munição.`);
    if (caliber) loss.add(`Só serve para armas compatíveis com ${caliber.name}.`);
  }

  if (gear?.key === CP_DECK_ITEM) {
    const model = CP_DECKS.find((entry) => entry.quality === line.detail) ?? CP_DECKS[0];
    gain.add(`Modelo ${model.label} com ${spaces(model.slots)} para programas e peças.`);
    if (sheet.netrunning.deckSlots) {
      loss.add('Vai para o inventário. Escolha o aparelho na aba Net para usá-lo.');
    }
    const used = sheet.netrunning.programs.reduce((sum, entry) => sum + entry.slots, 0);
    if (used > model.slots) {
      loss.add(`Seus programas ocupam ${spaces(used)} e não cabem todos neste modelo.`);
    }
  }
  if (gear?.data.type === 'hardware' && gear.key !== 'hardware-traje-corporal') {
    if (gear.data.slots) loss.add(`Ocupa ${spaces(gear.data.slots)} no computador de invasão.`);
    if (!sheet.netrunning.deckSlots) loss.add('Precisa de um computador de invasão para usar.');
  }
  if (gear?.data.type === 'attachment' && gear.data.slots) {
    loss.add(`Ocupa ${spaces(gear.data.slots)} na arma.`);
  }
  if (gear?.data.type === 'vehicle') {
    for (const fact of vehicleShopFacts(gear.data)) {
      add(/mínimo|preço por/i.test(fact) ? loss : gain, fact);
    }
    const rooms = vehicleRoomRule(gear.data.text);
    if (rooms) loss.add(`A compra exige pelo menos ${rooms.min} quartos.`);
  }
  if (gear?.data.type === 'housing' || gear?.data.type === 'lifestyle') {
    if (gear.data.cost) {
      loss.add(`Despesa mensal de ${gear.data.cost.toLocaleString('pt-BR')} eb.`);
    }
  }

  if (program) {
    const data = program.data;
    add(gain, data.class);
    if (data.atk) gain.add(`Ataque ${data.atk}.`);
    if (data.def) gain.add(`Defesa ${data.def}.`);
    if (data.rez) gain.add(`Resistência ${data.rez}.`);
    if (data.per) gain.add(`Percepção ${data.per}.`);
    if (data.spd) gain.add(`Velocidade ${data.spd}.`);
    if (data.slots) {
      loss.add(`Ocupa ${spaces(data.slots * line.quantity)} no computador de invasão.`);
    }
    for (const warning of programPurchaseWarnings(sheet, book, line)) add(loss, warning);
  }

  if (chrome && !medical) {
    const data = chrome.data;
    const pair = data.paired || line.detail === 'par';
    if (pair) gain.add('Um implante de cada lado.');
    if (data.gives) gain.add(`Abre ${spaces(data.gives)} por peça para outras opções.`);
    if (data.uses) {
      loss.add(
        pair
          ? `Ocupa ${spaces(data.uses)} de cada lado.`
          : `Ocupa ${spaces(data.uses)} para instalação.`,
      );
    }
    if (data.base) {
      const base = book.cyberware.find((entry) => entry.key === data.base);
      loss.add(base ? `Exige ${base.name}.` : 'Exige uma base compatível.');
    }
    if (data.paired) loss.add('Precisa instalar o par.');
    if (data.costsHumanity || data.humanity > 0) {
      loss.add('Custa Humanidade. Muitos implantes podem afastar você das pessoas.');
    }
    if (chrome.key === 'sandevistan' || chrome.key === 'kerenzikov') {
      loss.add('Só pode ter um acelerador de reflexos instalado.');
    }
    if (chrome.key === 'sandevistan')
      loss.add('Depois de usar, espere uma hora para ligar de novo.');
    if (chrome.key === 'cyberdeck') gain.add('Oferece sete espaços para programas.');
    add(gain, installNote(chrome));
  }

  if (check) {
    add(loss, check.blocked);
    add(loss, check.duplicate);
    if (check.danger) loss.add('A mente do personagem já está no limite. Instalar é arriscado.');
    for (const text of check.lines) {
      if (medical || /^(?:Abre |Instalação:|Chipware:)/i.test(text)) continue;
      add(
        /ocupad|preço dobrado|já tem|sem lado|lugar da prótese|não cabe/i.test(text) ? loss : gain,
        text,
      );
    }
  }

  const positive = cpExplain([...gain].join(' ') || item?.name || 'Item selecionado.');
  const negative = cpExplain([...loss].join(' ') || 'nada além do dinheiro');
  return {
    gain: positive,
    loss: negative,
    message: `Você ganha: ${positive}\n\nVocê perde: ${negative}`,
  };
}
