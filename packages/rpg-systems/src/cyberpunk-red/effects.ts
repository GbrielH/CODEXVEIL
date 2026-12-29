/**
 * O que cada implante do livro muda na ficha. Auditoria dos 96 cyberwares (21/12/2026): toda peça
 * tem uma linha aqui, e o teste de `effects.test.ts` falha se faltar alguma. As frases são nossas;
 * os números vêm do livro importado (p. 110-117, 183, 227 e 355).
 *
 * - `numero`: soma sozinho num valor da ficha (STAT, PV, SP, iniciativa, perícia, cura, ataque).
 * - `situacao`: soma quando a situação acontece (ouvindo, cantando, alvo longe); vira um botão no
 *   "Próximo teste" ou entra pela distância.
 * - `arma`: aparece nos Ataques, com dano e perícia.
 * - `espaco`: abre lugar para outras peças.
 * - `passivo`: sempre ligado, sem número no livro (imunidade, sentido, comunicação); aparece no
 *   cartão "Sempre ligado no seu corpo" da aba Jogo.
 * - `uso`: tem botão de usar no cartão "Cromo em uso".
 * - `visual`: o livro não dá efeito de jogo; é aparência ou história.
 */
import type { CyberpunkSheet } from './sheet';

export type CpEffectKind = 'numero' | 'situacao' | 'arma' | 'espaco' | 'passivo' | 'uso' | 'visual';
export interface CpChromeEffect {
  kind: CpEffectKind;
  /** O que muda, em uma frase para quem está começando. */
  text: string;
}

export const cpEffectKindLabels: Record<CpEffectKind, string> = {
  numero: 'Já somado na ficha',
  situacao: 'Soma quando acontece',
  arma: 'Arma nos Ataques',
  espaco: 'Abre espaços',
  passivo: 'Sempre ligado',
  uso: 'Você liga na cena',
  visual: 'Aparência',
};

const effect = (kind: CpEffectKind, text: string): CpChromeEffect => ({ kind, text });

export const CP_CHROME_EFFECTS: Readonly<Record<string, CpChromeEffect>> = {
  // Moda
  biomonitor: effect('passivo', 'Mostra seus sinais vitais o tempo todo e pode avisar o Agente.'),
  'fio-metalico-emp': effect('visual', 'Linhas prateadas na pele. Só aparência.'),
  'lentes-de-contato-mutativas': effect('visual', 'Muda a cor dos olhos quando quiser.'),
  'pigmentacao-artificial': effect(
    'numero',
    'Com o Techcabelo, soma +2 em Cuidados Pessoais sozinho.',
  ),
  'relogio-subdermico': effect('passivo', 'Você sempre sabe que horas são.'),
  'tatuagem-luminosa': effect(
    'numero',
    'Com três ou mais tatuagens, soma +2 em Guarda-roupa e Estilo sozinho.',
  ),
  techcabelo: effect(
    'numero',
    'Com a Pigmentação Artificial, soma +2 em Cuidados Pessoais sozinho.',
  ),
  // Neural
  'link-neural': effect('espaco', 'Abre 5 espaços para neuralware e libera plugs e chips.'),
  kerenzikov: effect('numero', 'Soma +2 na Iniciativa, sempre.'),
  sandevistan: effect('uso', 'Ligado, soma +3 na Iniciativa por 1 minuto.'),
  'soquete-para-chipware': effect('espaco', 'Encaixe para um chip.'),
  'chip-de-habilidade': effect('numero', 'A perícia do chip vale nível 3 (se a sua for menor).'),
  'chip-de-memoria': effect('passivo', 'Guarda dados, vídeos e áudio dos outros implantes.'),
  'editor-de-dor': effect('numero', 'Tira o −2 de Gravemente Ferido das rolagens.'),
  'analisador-quimico': effect('passivo', 'Identifica a composição de uma substância ao testá-la.'),
  'olfato-aprimorado': effect('passivo', 'Pode usar Rastrear seguindo pelo cheiro.'),
  'tato-aprimorado': effect('passivo', 'Com a mão no chão, percebe movimento a até 20 m.'),
  'gravador-de-neurodanca': effect('passivo', 'Grava o que você sente e vive.'),
  'plugs-de-interface': effect('passivo', 'Conecta você a máquinas, armas inteligentes e decks.'),
  // Olhos
  cyberolho: effect('espaco', 'Abre 3 espaços para opções de olho.'),
  antiofuscante: effect('passivo', 'Imune a clarões e flashes.'),
  'cor-mutativa': effect('visual', 'Muda a cor e o desenho do olho.'),
  dartgun: effect('arma', 'Um tiro de dardo escondido no olho, com o dano da Pistola de Dardos.'),
  'detector-de-radiacao': effect('passivo', 'Vê radiação a até 100 m, em azul.'),
  'display-chyron': effect('passivo', 'Mostra mensagens e vídeo dentro da sua visão.'),
  'imagem-aperfeicoada': effect(
    'numero',
    'Soma +2 em Percepção, Leitura Labial e Esconder/Revelar Objeto.',
  ),
  'lente-de-aumento': effect(
    'situacao',
    'Soma +1 no tiro mirado com o alvo a 51 m ou mais; entra sozinho pela distância. Vê detalhes a até 800 m.',
  ),
  'luz-baixa-infravermelho-uv': effect(
    'passivo',
    'Ignora a penalidade de escuridão, fumaça e nevoeiro.',
  ),
  'micro-video': effect('passivo', 'Grava áudio e vídeo pelo olho.'),
  'sensor-de-mira': effect('situacao', 'Soma +1 no tiro mirado; entra sozinho ao escolher Mirado.'),
  virtuality: effect('passivo', 'Vê o ciberespaço por cima do mundo real.'),
  'visao-microscopica': effect('passivo', 'Amplia a visão em até 400 vezes.'),
  'suporte-multi-optico': effect('espaco', 'Permite até 5 Cyberolhos a mais.'),
  // Áudio
  'conjunto-de-cyberaudio': effect('espaco', 'Abre 3 espaços para opções de ouvido.'),
  'agente-interno': effect('passivo', 'Um Agente (celular inteligente) dentro da cabeça.'),
  'amortecedor-de-ruido': effect('passivo', 'Imune a efeitos de ruído alto.'),
  'analisador-de-estresse-por-voz': effect(
    'numero',
    'Soma +2 em Percepção Humana e Interrogatório.',
  ),
  'audicao-amplificada': effect(
    'situacao',
    'Soma +2 em Percepção quando você está ouvindo: marque "Ouvindo" na aba Jogo antes de rolar.',
  ),
  'audio-gravador': effect('passivo', 'Grava tudo o que você ouve.'),
  'codificador-decodificador': effect(
    'passivo',
    'Embaralha o que você fala e decifra o que chega.',
  ),
  'detector-de-escutas': effect('passivo', 'Apita a até 2 m de uma escuta.'),
  'detector-de-radar': effect('passivo', 'Avisa de radar ligado a até 100 m.'),
  localizador: effect('passivo', 'Segue um localizador ligado a até 1 milha (1,6 km).'),
  'radio-comunicador': effect('passivo', 'Fala por rádio a até 1 km.'),
  'radio-scanner-music-player': effect('passivo', 'Toca música e escuta rádios a até 1 km.'),
  'matriz-de-sensores': effect('espaco', 'Abre 5 espaços a mais no Conjunto de Cyberáudio.'),
  // Interno
  'aglutinador-de-toxina': effect('numero', 'Soma +2 em Resistir Tortura/Drogas.'),
  'anticorpos-reforcados': effect('numero', 'O descanso cura o dobro do CORPO por dia.'),
  audiovox: effect(
    'situacao',
    'Soma +2 em Atuação e Tocar Instrumento quando você canta: marque "Cantando" na aba Jogo antes de rolar.',
  ),
  cybervibora: effect('arma', 'Arma branca muito pesada saindo da garganta.'),
  'enxerto-muscular-e-malha-ossea': effect(
    'numero',
    'Soma +2 no CORPO (até 10), o que sobe PV, limite de ferimento e Teste de Morte.',
  ),
  'filtros-nasais': effect('passivo', 'Imune a gases tóxicos e fumaça.'),
  guelras: effect('passivo', 'Respira debaixo d’água.'),
  'implante-contraceptivo': effect('visual', 'Sem efeito de jogo.'),
  'midnight-ladytm-implante-sexual': effect('visual', 'Sem efeito de jogo.'),
  'mr-studdtm-implante-sexual': effect('visual', 'Sem efeito de jogo.'),
  'radar-sonar-implantado': effect('passivo', 'Varre o terreno em 50 m (não passa por cobertura).'),
  'suprimento-de-oxigenio': effect('uso', '30 minutos de ar; recarrega em 1 hora.'),
  vampiros: effect('arma', 'Presas: arma branca leve de qualidade excelente (+1 no ataque).'),
  // Externo
  'armadura-subdermica': effect('numero', 'SP 11 no corpo e na cabeça (vale a maior proteção).'),
  'bolso-subdermico': effect('passivo', 'Bolso de 5 × 10 cm escondido sob a pele.'),
  'coldre-oculto': effect('passivo', 'Guarda uma arma escondida dentro do corpo.'),
  'malha-subdermica': effect('numero', 'SP 7 no corpo e na cabeça (vale a maior proteção).'),
  // Braços e pernas
  cyberbraco: effect('espaco', 'Abre 4 espaços; o soco passa a causar pelo menos 2d6.'),
  cyberperna: effect('espaco', 'Abre 3 espaços para opções de perna.'),
  'mao-padrao': effect('visual', 'Mão de máquina que funciona como a sua.'),
  'pe-padrao': effect('visual', 'Pé de máquina que funciona como o seu.'),
  'aderencia-aprimorada': effect('passivo', 'Escalar não custa mais movimento.'),
  'nadadeiras-embutidas': effect('passivo', 'Nadar não custa mais movimento.'),
  'salto-aprimorado': effect('passivo', 'Saltar não custa mais movimento.'),
  'patins-embutidos': effect('uso', 'À mostra, somam 6 m quando você usa a Ação de Corrida.'),
  'arma-a-distancia-embutida': effect(
    'arma',
    'Guarda uma arma de fogo de uma mão sua dentro do braço: escolha qual na peça.',
  ),
  'arma-branca-embutida': effect(
    'arma',
    'Guarda uma arma branca sua dentro do braço: escolha qual na peça.',
  ),
  arranhadores: effect('arma', 'Unhas afiadas: arma branca leve.'),
  estripadores: effect('arma', 'Garras: arma branca média.'),
  wolvers: effect('arma', 'Garras longas: arma branca pesada.'),
  'slice-n-dice': effect('arma', 'Chicote de monofilamento: arma branca média.'),
  'soqueira-grande': effect('arma', 'Juntas blindadas: arma branca média.'),
  'lamina-embutida': effect('arma', 'Lâmina no pé: arma branca leve.'),
  'lancador-de-granadas-embutido': effect(
    'arma',
    'Um tiro de granada escondido no braço, com o dano do Lançador de Granadas.',
  ),
  'escudo-embutido': effect('numero', 'Escudo de 10 PV que você controla na aba Jogo.'),
  'camera-de-ombro': effect('passivo', 'Filma a cena por cima do ombro.'),
  'cobertura-de-plastico': effect('visual', 'Cores e padrões para o membro.'),
  'cobertura-de-supercromo': effect('numero', 'Soma +2 em Guarda-roupa e Estilo.'),
  'cobertura-realskinntm': effect('visual', 'O membro parece pele de verdade.'),
  cyberdeck: effect('numero', 'Um cyberdeck no braço: os programas ficam na aba Net.'),
  'empunhadura-subdermica': effect('passivo', 'Usa armas inteligentes sem Plugs de Interface.'),
  'encaixe-de-troca-rapida': effect('uso', 'Tirar ou pôr um cyberbraço gasta uma Ação.'),
  'ferramentas-embutidas': effect('passivo', 'Chave, broca e ferramentas nos dedos, sempre à mão.'),
  'mao-gancho': effect('uso', 'Dispara a mão com um cabo de até 30 m.'),
  medscanner: effect('numero', 'Soma +2 em Primeiros Socorros e Paramédico.'),
  'protecao-reforcada': effect('passivo', 'O membro não desliga com pulso EMP.'),
  techscanner: effect(
    'numero',
    'Soma +2 em Tecnologia Básica, Cybertecnologia, Eletrônica/Segurança, Armas e Veículos.',
  ),
  // Borgware
  'encaixe-de-ombro-artificial': effect('espaco', 'Permite mais 2 Cyberbraços.'),
  'frame-linear-implantado-beta': effect(
    'numero',
    'O CORPO vira 14, com PV e Teste de Morte juntos.',
  ),
  'frame-linear-implantado-sigma': effect(
    'numero',
    'O CORPO vira 12, com PV e Teste de Morte juntos.',
  ),
};

type Cyberware = CyberpunkSheet['cyberware'][number];

/** Implantes sempre ligados, para o cartão da aba Jogo (uma linha por tipo de peça). */
export function chromePassives(
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
): { key: string; name: string; text: string }[] {
  const seen = new Map<string, { key: string; name: string; text: string }>();
  for (const piece of sheet.cyberware) {
    const found = CP_CHROME_EFFECTS[piece.key];
    if (found?.kind === 'passivo' && !isMedical(piece))
      seen.set(piece.key, { key: piece.key, name: piece.name, text: found.text });
  }
  return [...seen.values()];
}

// --- Classe médica (p. 227) --------------------------------------------------------------------------

/**
 * Substituto médico: devolve a parte perdida e nada além. Sem espaços para opções, sem perda de
 * Humanidade, e não conta como cyberware para causar dano. Vem junto do tratamento no hospital.
 */
export const isMedical = (piece: Pick<Cyberware, 'grade'>): boolean => piece.grade === 'medica';
export const CP_MEDICAL_KEYS = [
  'cyberbraco',
  'cyberperna',
  'cyberolho',
  'mao-padrao',
  'pe-padrao',
] as const;
export const canBeMedical = (key: string): boolean =>
  (CP_MEDICAL_KEYS as readonly string[]).includes(key);
export const CP_MEDICAL_SEAL = 'Classe médica: sem custo de Humanidade';
export const CP_MEDICAL_HELP =
  'Classe médica é a prótese do hospital: devolve o braço, a perna, o olho, a mão ou o pé perdido e funciona como o original. Não custa Humanidade, mas não tem espaços, não aceita armas nem opções e não deixa o soco mais forte. Já vem no tratamento da lesão; para ter opções, troque pela peça comum, que custa Humanidade.';

/** Selo da peça: classe médica, comum que custa Humanidade ou sem custo. `lost` só na vista do mestre. */
export function chromeSeal(
  piece: Pick<Cyberware, 'grade' | 'humanityLost'>,
  gm: boolean,
): { tone: 'success' | 'danger' | 'neutral'; text: string } {
  if (isMedical(piece)) return { tone: 'success', text: CP_MEDICAL_SEAL };
  if (piece.humanityLost > 0)
    return { tone: 'danger', text: gm ? `Humanidade −${piece.humanityLost}` : 'Custa Humanidade' };
  return { tone: 'neutral', text: 'Sem custo de Humanidade' };
}

// --- Situações que somam ou tiram (implantes e lesões) ------------------------------------------------

export interface CpSituational {
  id: string;
  /** Texto do botão: "Ouvindo". */
  label: string;
  source: string;
  value: number;
  /** Perícias em que vale; vazio = qualquer ação. */
  skills: readonly string[];
}

const SITUATIONS: Readonly<Record<string, Omit<CpSituational, 'source'>>> = {
  'audicao-amplificada': { id: 'ouvindo', label: 'Ouvindo', value: 2, skills: ['perception'] },
  audiovox: { id: 'cantando', label: 'Cantando', value: 2, skills: ['acting', 'play-instrument'] },
};

/** "-4 para todas as Ações envolvendo a Fala." e "Testes de Percepção envolvendo a Visão". */
const injurySituations = (injury: CyberpunkSheet['injuries'][number]): CpSituational[] => {
  const out: CpSituational[] = [];
  const all = /-(\d+) par[^ ]* todas as Ações envolvendo (?:a |o |esta |este )?([\p{L}]+)/iu.exec(
    injury.text,
  );
  if (all)
    out.push({
      id: `lesao-${injury.name}-${all[2]}`.toLowerCase(),
      label: `Usa ${/m[ãa]o/i.test(all[2]!) ? 'a mão ferida' : `a ${all[2]!.toLowerCase()}`}`,
      source: injury.name,
      value: -Number(all[1]),
      skills: [],
    });
  const sense = /-(\d+)[^.]*Testes de Percepção envolvendo (?:a |o )?([\p{L}]+)/iu.exec(
    injury.text,
  );
  if (sense)
    out.push({
      id: `lesao-${injury.name}-${sense[2]}`.toLowerCase(),
      label: /vis/i.test(sense[2]!) ? 'Precisa ver' : 'Precisa ouvir',
      source: injury.name,
      value: -Number(sense[1]),
      skills: ['perception'],
    });
  return out;
};

/** Botões de situação desta ficha para o próximo teste (vazio na maioria das fichas). */
export function situationalModifiers(
  sheet: Pick<CyberpunkSheet, 'cyberware' | 'injuries'>,
): CpSituational[] {
  const out = new Map<string, CpSituational>();
  for (const piece of sheet.cyberware) {
    const found = SITUATIONS[piece.key];
    if (found && !out.has(found.id)) out.set(found.id, { ...found, source: piece.name });
  }
  for (const injury of sheet.injuries)
    if (!injury.quickFixed)
      for (const item of injurySituations(injury)) if (!out.has(item.id)) out.set(item.id, item);
  return [...out.values()];
}

/** Situações marcadas que valem para esta perícia (`''` = teste de STAT puro). */
export const activeSituations = (
  sheet: Pick<CyberpunkSheet, 'cyberware' | 'injuries'>,
  active: readonly string[],
  skill: string,
): CpSituational[] =>
  situationalModifiers(sheet).filter(
    (item) => active.includes(item.id) && (!item.skills.length || item.skills.includes(skill)),
  );
