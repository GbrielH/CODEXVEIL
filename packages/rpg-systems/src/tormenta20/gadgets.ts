/**
 * Resumo de mesa das engenhocas: o que a magia imitada dá em números, sem ler o texto inteiro. Tudo
 * sai do texto da magia (livro importado) e da ficha na hora, então nada fica gravado para divergir.
 * As três magias mais usadas têm os números guardados aqui, para a ficha funcionar sem o livro.
 */
import { t20AttributeLabels, type T20Attribute } from './attributes';
import { plainT20 } from './content';
import { hasT20Power } from './defense-attribute';
import type { T20Derived } from './derived';
import type { T20Sheet } from './sheet';
import type { T20Gadget } from './sheet-view';

/** O que o resumo precisa saber da magia (as magias do livro já têm estes campos). */
export interface T20GadgetSpell {
  name: string;
  execution: string;
  range: string;
  target: string;
  area: string;
  effect: string;
  duration: string;
  resistance: string;
  text: string;
}

export interface T20GadgetFact {
  label: string;
  value: string;
}

export interface T20GadgetSummary {
  /** O que importa na mesa, em destaque. */
  highlights: T20GadgetFact[];
  rows: T20GadgetFact[];
  /** Ordens que o conjurador dá à criatura, cada uma com o custo dela. */
  orders: { name: string; cost: string; text: string }[];
  /** Aviso sobre a origem dos números, quando eles não vêm do livro importado. */
  note?: string;
  /** `false`: nem o livro nem o Codexveil têm esta magia; vale a descrição do jogador. */
  known: boolean;
}

export interface T20GadgetLimit {
  limit: number;
  /** De onde vem ("Inteligência 5", "Manutenção Eficiente +3"). */
  parts: string[];
}

const signed = (value: number) => (value < 0 ? `${value}` : `+${value}`);

/** Quantas engenhocas dá para manter: a Inteligência, e +3 com Manutenção Eficiente. */
export function t20GadgetLimit(sheet: T20Sheet): T20GadgetLimit {
  const intelligence = sheet.attributes.int;
  const parts = [`${t20AttributeLabels.int.name} ${intelligence}`];
  let limit = Math.max(0, intelligence);
  if (hasT20Power(sheet, 'manutencao eficiente')) {
    limit += 3;
    parts.push('Manutenção Eficiente +3');
  }
  return { limit, parts };
}

const base = { target: '', area: '', effect: '', resistance: '' };
const HEROES_NOTE =
  'Esta magia é do suplemento Heróis de Arton, que não está importado aqui: os números vieram de uma lista feita por fãs. Confirme com o mestre.';
const KNOWN: readonly (T20GadgetSpell & { note?: string })[] = [
  {
    ...base,
    name: 'Descobrir Fraqueza',
    execution: 'movimento',
    range: 'curto',
    target: '1 criatura',
    duration: 'instantânea',
    resistance: 'Vontade evita',
    text: '',
    note: HEROES_NOTE,
  },
  {
    ...base,
    name: 'Conjurar Monstro',
    execution: 'completa',
    range: 'curto',
    effect: '1 criatura conjurada',
    duration: 'sustentada',
    text: '',
  },
  {
    ...base,
    name: 'Armadura Arcana',
    execution: 'padrão',
    range: 'pessoal',
    target: 'você',
    duration: 'cena',
    text: '+5 na Defesa',
  },
  {
    ...base,
    name: 'Toque Chocante',
    execution: 'padrão',
    range: 'toque',
    target: '1 criatura',
    duration: 'instantânea',
    resistance: 'Fortitude reduz à metade',
    text: 'causando 2d8+2 pontos de dano de eletricidade',
  },
];

const EXECUTIONS: Record<string, string> = {
  livre: 'ação livre',
  movimento: 'ação de movimento',
  padrao: 'ação padrão',
  completa: 'ação completa (padrão + movimento)',
  reacao: 'reação',
};
const RANGES: Record<string, string> = {
  pessoal: 'você mesmo',
  toque: 'toque (1,5 m)',
  curto: 'curto (9 m)',
  medio: 'médio (30 m)',
  longo: 'longo (90 m)',
};
const DURATIONS: Record<string, string> = {
  instantanea: 'instantânea',
  cena: 'a cena toda',
  sustentada: 'enquanto pagar 1 PM no início de cada turno seu',
};
const say = (map: Record<string, string>, text: string) => map[plainT20(text)] ?? text;
const capital = (text: string) => text.charAt(0).toLocaleUpperCase('pt-BR') + text.slice(1);

/** Primeiro trecho achado no texto da magia; sem livro (ou texto diferente), o valor guardado. */
const read = (text: string, pattern: RegExp, fallback: string) =>
  text.match(pattern)?.[1]?.trim() ?? fallback;

/** Valores de Fortitude, Reflexos ou Vontade viram "Fortitude CD 17 reduz à metade". */
const resistanceText = (resistance: string, dc: number) =>
  /fortitude|reflexos|vontade/i.test(resistance)
    ? capital(resistance.replace(/(fortitude|reflexos|vontade)/i, `$1 CD ${dc}`))
    : capital(resistance);

function monster(spell: T20GadgetSpell, derived: T20Derived): Omit<T20GadgetSummary, 'known'> {
  const { text } = spell;
  const move = read(text, /deslocamento (\d+(?:,\d+)?) ?m\b/i, '9');
  const damage = read(text, /causa (\d+d\d+(?:\+\d+)?) pontos de dano/i, '2d4+2');
  const hitPoints = read(text, /(\d+) pontos de vida/i, '20');
  const strength = read(text, /For (\d+)/, '2');
  const dexterity = read(text, /Des (\d+)/, '3');
  const reflexes = signed(derived.skills.reflexos.total);
  return {
    highlights: [
      { label: 'Pontos de vida', value: hitPoints },
      { label: 'Defesa (igual à sua)', value: String(derived.defense) },
      { label: 'Deslocamento', value: `${move} m` },
      { label: 'Dano do ataque', value: damage },
    ],
    rows: [
      {
        label: 'Atributos',
        value: `Força +${strength}, Destreza +${dexterity}; os outros são nulos`,
      },
      { label: 'Reflexos', value: `${reflexes}, igual ao seu` },
      { label: 'Imune a', value: 'tudo que pede teste de Fortitude ou Vontade' },
      {
        label: 'Quando age',
        value:
          'no início de cada turno seu, a partir da próxima rodada, com 1 ação de movimento por rodada; só age com ordem',
      },
      { label: 'Quantos', value: '1 monstro por vez' },
    ],
    orders: [
      {
        name: 'Mover',
        cost: 'ação padrão sua',
        text: `anda o dobro do deslocamento (${String(2 * Number(move.replace(',', '.'))).replace('.', ',')} m) nesta rodada`,
      },
      {
        name: 'Atacar',
        cost: 'ação padrão sua',
        text: `${damage} de dano em uma criatura ao lado dele, sem teste de ataque`,
      },
      {
        name: 'Lançar Magia',
        cost: 'ação padrão sua + os PM da magia',
        text: 'uma magia sua, de ação padrão ou mais rápida, sai a partir dele',
      },
    ],
  };
}

/**
 * Resumo prático de uma engenhoca. `spell` é a magia do livro (ou `null` sem livro); os números que
 * dependem do inventor (Defesa, Reflexos, CD, teste para ativar) vêm da ficha na hora.
 */
export function t20GadgetSummary(
  gadget: T20Gadget,
  spell: T20GadgetSpell | null | undefined,
  sheet: T20Sheet,
  derived: T20Derived,
): T20GadgetSummary {
  const name = plainT20(gadget.spell);
  const stored = spell ? undefined : KNOWN.find((entry) => plainT20(entry.name) === name);
  const found = spell ?? stored ?? null;
  const attribute: T20Attribute = 'int';
  const dc = 10 + derived.halfLevel + derived.attributes[attribute];
  const craft = derived.skills.oficio;
  // Ativar é no mínimo uma ação padrão, e o teste sofre a penalidade da armadura vestida.
  const quick = !found || ['livre', 'movimento', 'reacao'].includes(plainT20(found.execution));
  const penalty =
    derived.skills.ladinagem.parts.find((part) => part.label === 'Penalidade de armadura')?.value ??
    0;
  const activation: T20GadgetFact = {
    label: 'Ativar',
    value: `${quick ? EXECUTIONS.padrao : say(EXECUTIONS, found.execution)} e teste de Ofício (engenhoqueiro) ${signed(craft.total + penalty)}${penalty ? ` (já com ${penalty} da armadura)` : ''} contra CD ${15 + gadget.cost + 5 * gadget.uses} (15 + ${gadget.cost} do custo${gadget.uses ? ` + ${5 * gadget.uses} pelos usos de hoje` : ''}); se falhar, ela enguiça até 1 hora de conserto`,
  };
  if (!found) return { highlights: [], rows: [activation], orders: [], known: false };

  const summary: Omit<T20GadgetSummary, 'known'> = { highlights: [], rows: [], orders: [] };
  if (name === 'conjurar monstro') Object.assign(summary, monster(found, derived));
  else {
    const defense = Number(read(found.text, /\+(\d+) na Defesa/i, '0'));
    if (defense) {
      summary.highlights.push({ label: 'Bônus', value: `+${defense} Defesa` });
      if (name === 'armadura arcana') {
        // Não soma com o bônus da armadura vestida: vale o maior dos dois.
        const armor = sheet.defense.armor;
        const total = derived.defense + Math.max(0, defense - armor);
        summary.highlights.push({ label: 'Sua Defesa com ela', value: String(total) });
        summary.rows.push({
          label: 'Como soma',
          value: armor
            ? `não soma com o +${armor} da armadura vestida: vale o maior, então a Defesa vai de ${derived.defense} para ${total}. Soma com escudo e outras magias`
            : `a Defesa vai de ${derived.defense} para ${total}. Soma com escudo e outras magias, não com armadura`,
        });
      }
    }
    const damage = found.text.match(
      /(\d+d\d+(?:\+\d+)?) pontos de dano(?: de ([a-zà-ú]+(?: ou [a-zà-ú]+)?))?/i,
    );
    if (damage)
      summary.highlights.push({
        label: damage[2] ? `Dano de ${damage[2]}` : 'Dano',
        value: damage[1]!,
      });
    const healing = found.text.match(/(?:cura|recupera|curando)\D{0,20}(\d+d\d+(?:\+\d+)?)/i);
    if (healing) summary.highlights.push({ label: 'Cura', value: healing[1]! });
    if (found.resistance)
      summary.highlights.push({
        label: 'O alvo testa',
        value: resistanceText(found.resistance, dc),
      });
    if (name === 'descobrir fraqueza')
      summary.highlights.push({
        label: 'Teste para identificar',
        value: `1d20 ${signed(craft.total + 10)}`,
      });
    if (name === 'descobrir fraqueza')
      summary.rows.push(
        {
          label: 'O que revela',
          value: 'os pontos fracos e as características da criatura, conforme o teste',
        },
        {
          label: 'O teste',
          value: `o mesmo Ofício (engenhoqueiro) ${signed(craft.total)}, com +10 da magia`,
        },
      );
    if (name === 'toque chocante')
      summary.rows.push({
        label: 'Alvo com armadura de metal',
        value: '–5 no teste de resistência dele',
      });
    if (found.target) summary.rows.push({ label: 'Alvo', value: found.target });
    if (found.area) summary.rows.push({ label: 'Área', value: found.area });
    if (found.effect) summary.rows.push({ label: 'Efeito', value: found.effect });
  }
  summary.rows.push(
    { label: 'Alcance', value: say(RANGES, found.range) },
    { label: 'Duração', value: say(DURATIONS, found.duration) },
    activation,
  );
  summary.rows = summary.rows.filter((row) => row.value);
  return { ...summary, ...(stored?.note ? { note: stored.note } : {}), known: true };
}
