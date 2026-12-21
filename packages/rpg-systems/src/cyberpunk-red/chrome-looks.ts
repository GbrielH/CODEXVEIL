/**
 * Imagem de cada cromo e o que ele muda na aparência, para a ficha e para os prompts de imagem.
 *
 * As imagens são arte original do Codexveil (pacote `codexveil-cromos-completo`), uma por item do
 * livro, servidas pelo site em `/cyberpunk/cromos/<chave>.webp`; o app busca do mesmo endereço.
 * Item sem imagem própria usa a miniatura da categoria (`chromeThumb`).
 *
 * As descrições de aparência são palavras nossas, só do que se vê de fora; cromo interno ou neural
 * não muda a foto e não gera prompt.
 */
import { cpRoleLabels } from './data';
import { pieceSide } from './rules';
import type { CpCyberware, CyberpunkSheet } from './sheet';

/** Itens do livro com imagem própria (a chave do item é o nome do arquivo). */
export const CP_CHROME_IMAGE_KEYS = [
  'biomonitor',
  'pigmentacao-artificial',
  'fio-metalico-emp',
  'tatuagem-luminosa',
  'lentes-de-contato-mutativas',
  'relogio-subdermico',
  'techcabelo',
  'link-neural',
  'gravador-de-neurodanca',
  'soquete-para-chipware',
  'plugs-de-interface',
  'kerenzikov',
  'sandevistan',
  'olfato-aprimorado',
  'editor-de-dor',
  'chip-de-habilidade',
  'tato-aprimorado',
  'cyberolho',
  'antiofuscante',
  'display-chyron',
  'cor-mutativa',
  'dartgun',
  'imagem-aperfeicoada',
  'luz-baixa-infravermelho-uv',
  'visao-microscopica',
  'micro-video',
  'detector-de-radiacao',
  'sensor-de-mira',
  'lente-de-aumento',
  'virtuality',
  'conjunto-de-cyberaudio',
  'audicao-amplificada',
  'audio-gravador',
  'detector-de-escutas',
  'localizador',
  'agente-interno',
  'amortecedor-de-ruido',
  'radio-comunicador',
  'radio-scanner-music-player',
  'detector-de-radar',
  'codificador-decodificador',
  'analisador-de-estresse-por-voz',
  'audiovox',
  'anticorpos-reforcados',
  'cybervibora',
  'guelras',
  'enxerto-muscular-e-malha-ossea',
  'suprimento-de-oxigenio',
  'midnight-ladytm-implante-sexual',
  'mr-studdtm-implante-sexual',
  'filtros-nasais',
  'aglutinador-de-toxina',
  'vampiros',
  'coldre-oculto',
  'malha-subdermica',
  'armadura-subdermica',
  'bolso-subdermico',
  'cyberbraco',
  'mao-padrao',
  'soqueira-grande',
  'cyberdeck',
  'mao-gancho',
  'medscanner',
  'lancador-de-granadas-embutido',
  'arma-branca-embutida',
  'escudo-embutido',
  'arma-a-distancia-embutida',
  'encaixe-de-troca-rapida',
  'estripadores',
  'arranhadores',
  'camera-de-ombro',
  'empunhadura-subdermica',
  'techscanner',
  'ferramentas-embutidas',
  'wolvers',
  'cyberperna',
  'pe-padrao',
  'aderencia-aprimorada',
  'salto-aprimorado',
  'patins-embutidos',
  'lamina-embutida',
  'nadadeiras-embutidas',
  'protecao-reforcada',
  'cobertura-realskinntm',
  'cobertura-de-supercromo',
  'encaixe-de-ombro-artificial',
  'frame-linear-implantado-beta',
  'frame-linear-implantado-sigma',
  'suporte-multi-optico',
  'matriz-de-sensores',
  // As 6 que faltavam (rodada de 20/12): com elas, todo cyberware do livro tem imagem própria.
  'analisador-quimico',
  'chip-de-memoria',
  'implante-contraceptivo',
  'radar-sonar-implantado',
  'slice-n-dice',
  'cobertura-de-plastico',
] as const;

const IMAGE_KEYS: ReadonlySet<string> = new Set(CP_CHROME_IMAGE_KEYS);

/** Caminho da imagem própria do item no site, ou `null` (use a miniatura da categoria). */
export function chromeImagePath(key: string): string | null {
  return IMAGE_KEYS.has(key) ? `/cyberpunk/cromos/${key}.webp` : null;
}

/**
 * O que se vê de fora, por item. Só entram cromos que mudam a foto; armas e ferramentas que ficam
 * escondidas até serem usadas também ficam de fora.
 */
export const CP_CHROME_LOOKS: Readonly<Record<string, string>> = {
  biomonitor: 'um pequeno mostrador luminoso sob a pele do pulso',
  'pigmentacao-artificial': 'pele com pigmentação artificial, em cor ou padrão incomum',
  'fio-metalico-emp': 'fios metálicos finos desenhando linhas sobre a pele',
  'tatuagem-luminosa': 'tatuagens que brilham em neon na pele',
  'lentes-de-contato-mutativas': 'lentes de contato que mudam a cor dos olhos',
  'relogio-subdermico': 'um relógio digital luminoso sob a pele do dorso da mão',
  techcabelo: 'cabelo de fibras artificiais que brilham e mudam de cor',
  cyberolho: 'um olho cibernético, com íris mecânica e um brilho discreto',
  'cor-mutativa': 'o olho cibernético com a cor mudando',
  guelras: 'fendas de guelras dos dois lados do pescoço',
  vampiros: 'presas afiadas no lugar dos caninos',
  'enxerto-muscular-e-malha-ossea': 'corpo visivelmente mais musculoso e denso',
  'armadura-subdermica': 'placas rígidas sob a pele do tronco, com contornos aparentes',
  // Peças visíveis que faltavam no prompt (rodada de 20/12, noite).
  'malha-subdermica': 'uma trama fina de malha metálica aparecendo sob a pele',
  'conjunto-de-cyberaudio': 'uma pequena placa metálica com grade de som atrás da orelha',
  'link-neural': 'uma fileira de conectores metálicos na nuca, ao longo da coluna',
  'plugs-de-interface': 'plugues de interface metálicos no pulso, com cabos enroláveis',
  'soquete-para-chipware': 'uma entrada de chip metálica atrás da orelha',
  'mao-padrao': 'uma mão cibernética mecânica, com dedos articulados de metal',
  'pe-padrao': 'um pé cibernético mecânico, de metal articulado',
  'encaixe-de-troca-rapida': 'um anel de encaixe metálico no punho do membro cibernético',
  cyberbraco: 'um braço cibernético inteiro, mecânico, com juntas e placas de metal',
  cyberperna: 'uma perna cibernética mecânica, com juntas e placas de metal',
  'soqueira-grande': 'nós dos dedos reforçados com metal pesado',
  cyberdeck: 'um cyberdeck embutido no antebraço, com painel e conector',
  'mao-gancho': 'uma mão com um gancho lançador no pulso',
  arranhadores: 'unhas de metal afiadas',
  'camera-de-ombro': 'uma pequena câmera montada no ombro',
  'protecao-reforcada': 'placas de blindagem sobre o membro cibernético',
  'cobertura-de-plastico': 'o membro cibernético coberto de plástico liso e colorido',
  'cobertura-realskinntm': 'o membro cibernético coberto de pele sintética que parece natural',
  'cobertura-de-supercromo': 'o membro cibernético com acabamento de cromo espelhado',
  'encaixe-de-ombro-artificial': 'um encaixe mecânico nos ombros para um par extra de braços',
  'frame-linear-implantado-beta': 'um exoesqueleto metálico preso ao corpo (frame linear)',
  'frame-linear-implantado-sigma': 'um exoesqueleto metálico leve preso ao corpo (frame linear)',
  'suporte-multi-optico': 'um suporte com várias lentes ópticas na cabeça',
  'matriz-de-sensores': 'uma matriz de sensores montada na cabeça e nos ombros',
};

/** Aparência da peça, ou `null` quando ela não muda a foto. Membros e olhos dizem o lado. */
export function chromeLook(
  piece: Pick<CpCyberware, 'key'> & { side?: CpCyberware['side'] },
): string | null {
  const look = CP_CHROME_LOOKS[piece.key];
  if (!look) return null;
  return piece.side ? `${look}, no lado ${piece.side}` : look;
}

/** A peça com o lado resolvido (opções antigas herdam o do membro), para o prompt da foto. */
export const withPieceSide = (
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
  piece: CpCyberware,
): CpCyberware => ({ ...piece, side: pieceSide(sheet, piece) });

/** Aparências do corpo inteiro, juntando os dois lados ("nos dois lados") e sem repetir. */
function bodyLooks(pieces: readonly CpCyberware[]): string[] {
  const out: string[] = [];
  for (const piece of pieces) {
    const look = CP_CHROME_LOOKS[piece.key];
    if (!look) continue;
    const sides = new Set(pieces.filter((p) => p.key === piece.key).map((p) => p.side));
    out.push(
      sides.has('esquerdo') && sides.has('direito')
        ? `${look}, nos dois lados`
        : (chromeLook(piece) ?? look),
    );
  }
  return [...new Set(out)];
}

const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

/** Respostas do Lifepath que descrevem a aparência (roupa, cabelo, estilo). */
function lifepathLooks(sheet: Pick<CyberpunkSheet, 'lifepath'>): string[] {
  return sheet.lifepath
    .filter((entry) => /estilo|penteado|roupa/i.test(entry.title) && entry.text.trim())
    .map(
      (entry) =>
        `${entry.title.replace(/^Roupas e Estilo Pessoal:?\s*/i, '') || 'Estilo'}: ${clip(entry.text.trim(), 200)}`,
    );
}

/** Prompt padrão (opcional) para gerar a imagem do personagem numa IA, com o cromo visível. */
export function cyberpunkImagePrompt(
  sheet: Pick<CyberpunkSheet, 'identity' | 'roles' | 'lifepath' | 'cyberware'>,
  name: string,
): string {
  const role = sheet.roles[0] ? cpRoleLabels[sheet.roles[0].role].name : '';
  const looks = bodyLooks(sheet.cyberware.map((piece) => withPieceSide(sheet, piece)));
  const { identity } = sheet;
  return [
    `Retrato de personagem de RPG cyberpunk, num futuro sombrio de cidade grande, neon e alta tecnologia${name.trim() ? `: ${clip(name.trim(), 80)}` : ''}${role ? `, ${role}` : ''}.`,
    identity.age ? `Idade: ${clip(identity.age, 40)}.` : '',
    identity.origin ? `Origem: ${clip(identity.origin, 80)}.` : '',
    ...lifepathLooks(sheet).map((line) => `${line}.`),
    identity.appearance ? `Descrição: ${clip(identity.appearance, 4000)}.` : '',
    looks.length ? `Implantes cibernéticos visíveis: ${looks.join('; ')}.` : '',
    identity.personality
      ? `Personalidade que deve transparecer na pose e na expressão: ${clip(identity.personality, 2000)}.`
      : '',
    'Estilo: arte digital cyberpunk, luz de neon ciano e magenta, rua molhada de chuva ao fundo, meio corpo, alta riqueza de detalhes, sem texto nem marca d’água.',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Prompt rápido para editar a foto atual (anexada) só com um cromo: pôr ou tirar. Editar sobre a
 * foto mantém o mesmo personagem; gerar de novo do prompt inteiro sai outra pessoa.
 */
export function chromeQuickPrompt(
  piece: Pick<CpCyberware, 'key' | 'name'>,
  mode: 'add' | 'remove',
): string | null {
  const look = chromeLook(piece);
  if (!look) return null;
  const keep =
    'Use a foto anexada como referência fiel do personagem: mantenha rosto, cabelo, roupas, pose, enquadramento, cores e iluminação.';
  return mode === 'add'
    ? [
        keep,
        `Mude só uma coisa: adicione ${look} (${piece.name}).`,
        chromeImagePath(piece.key)
          ? 'Se uma segunda imagem estiver anexada, ela mostra o implante: use como referência de forma, não de estilo.'
          : '',
        'Mesmo estilo da foto, sem texto nem marca d’água.',
      ]
        .filter(Boolean)
        .join('\n')
    : [
        keep,
        `Mude só uma coisa: remova ${look} (${piece.name}) e devolva a parte natural do corpo, de carne e osso, no mesmo lugar.`,
        'Mesmo estilo da foto, sem texto nem marca d’água.',
      ].join('\n');
}
