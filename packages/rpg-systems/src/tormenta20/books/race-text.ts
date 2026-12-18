/**
 * Raças de Ameaças de Arton com escolhas na criação (Golem desperto, Kallyanach e Moreau): monta as
 * opções a partir do texto do próprio livro importado. Pacotes antigos não as trazem estruturadas:
 * uns têm a lista no texto da habilidade; em outros, um leitor antigo descartou as opções e a lista
 * só existe na seção do livro. Nenhum texto do livro fica aqui, só os nomes das regras.
 */
const GOLEM = ['Chassi', 'Fonte de energia', 'Tamanho'];
const BLESSING = 'Bênção de Kallyadranoch';
/** Habilidades nas seções das raças: onde uma acaba e a próxima começa. */
const HEADINGS = [
  ...GOLEM,
  BLESSING,
  'Criatura Artificial',
  'Propósito de Criação',
  'Longevidade',
  'Devotos',
];
const HEADING = new RegExp(`(?<=^|[.)]\\s|\\n)(${HEADINGS.join('|')})\\. (?=[\\p{Lu}x])`, 'gu');
const STARTS_WITH_HEADING = new RegExp(`^(?:${HEADINGS.join('|')})\\. `);
/** Título em Maiúsculas de Cada Palavra, sem pontuação (só as palavras curtas em minúsculas). */
const TITLE = /^\p{Lu}\p{L}+(?: (?:\p{Lu}\p{L}+|\p{Ll}{1,3}))+$/u;
const ATTRIBUTES: Record<string, string> = {
  Força: 'for',
  Destreza: 'des',
  Constituição: 'con',
  Inteligência: 'int',
  Sabedoria: 'sab',
  Carisma: 'car',
};
/** Só o deslocamento base; voo, escalada e natação ficam no texto. */
const SPEED = /[Ss]eu deslocamento é (\d+(?:,\d)?)m/;
const COUNTS: Record<string, number> = { um: 1, dois: 2, três: 3 };
const SIZES: Record<string, string> = { Pequeno: 'pequeno', Médio: 'medio', Grande: 'grande' };

interface RaceData {
  speed: number;
  attributes?: unknown;
  attributeChoice?: unknown;
  abilities: { name: string; text: string }[];
  choices: unknown[];
}

/** Junta as linhas quebradas do PDF; cada item da lista começa numa linha com "- ". */
function joinLines(text: string): string {
  let out = '';
  let inItem = false;
  let skipping = false;
  for (const line of text
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean)) {
    if (line.startsWith('- ')) {
      inItem = true;
      skipping = false;
      out += `\n${line}`;
      continue;
    }
    if (STARTS_WITH_HEADING.test(line)) {
      inItem = false;
      skipping = false;
      out += `\n${line}`;
      continue;
    }
    // Quadro lateral do livro no meio da lista: título sem ponto final depois de um item completo.
    if (inItem && /[.!?)]$/.test(out) && TITLE.test(line)) skipping = true;
    if (skipping) continue;
    out =
      /\p{L}-$/u.test(out) && /^\p{Ll}/u.test(line)
        ? `${out.slice(0, -1)}${line}`
        : `${out}${out ? ' ' : ''}${line}`;
  }
  return out;
}

/** Lista que ficou na mesma linha ("… magias. e - Sentidos…"): cada item volta a ter a sua. */
const splitInline = (text: string) => text.replace(/(?<=[.:)])\s+(?:e\s+)?- (?=\p{Lu})/gu, '\n- ');

/** "Constituição +2, Carisma –1" em `{ con: 2, car: -1 }`. */
function attributesOf(text: string): Record<string, number> {
  const attributes: Record<string, number> = {};
  for (const [, label, sign, value] of text.matchAll(
    /(Força|Destreza|Constituição|Inteligência|Sabedoria|Carisma)\s*([+–-])\s*(\d)/g,
  ))
    attributes[ATTRIBUTES[label!]!] = (sign === '+' ? 1 : -1) * Number(value);
  return attributes;
}

/** Texto de cada habilidade da seção da raça. */
function abilityTexts(section: string): Map<string, string> {
  const text = joinLines(section);
  const found = [...text.matchAll(HEADING)];
  return new Map(
    found.map((match, index) => [
      match[1]!,
      text.slice(match.index + match[0].length, found[index + 1]?.index ?? text.length),
    ]),
  );
}

function readOptions(group: string, text: string) {
  return joinLines(splitInline(text))
    .split(/\n- /)
    .slice(1)
    .flatMap((item) => {
      const match = /^([^.]{1,40})\.\s*(.*)$/s.exec(item.trim());
      if (!match) return [];
      const name = match[1]!.trim();
      // Sobras do PDF no fim do item: o "e" antes do último e o nome da raça da página seguinte.
      const body = match[2]!.trim().replace(/(?<=\.)\s+(?:e|Kallyanach)$/, '');
      // Só a primeira frase traz os atributos ("Força +1 e Constituição +1.").
      const first = body.split('.')[0]!;
      const free = /\+(\d) em (um|dois|três) atributos?/.exec(first);
      const speed = SPEED.exec(body);
      return [
        {
          name,
          text: `${name}. ${body}`.slice(0, 4000),
          attributes: attributesOf(first),
          ...(free
            ? { attributeChoice: { count: COUNTS[free[2]!]!, value: Number(free[1]) } }
            : {}),
          ...(speed ? { speed: Number(speed[1]!.replace(',', '.')) } : {}),
          ...(group === 'Tamanho' && SIZES[name] ? { size: SIZES[name] } : {}),
        },
      ];
    });
}

/** As opções de um grupo: da seção do livro ou, se ela não servir, do texto da habilidade. */
function findOptions(group: string, data: RaceData, sections: readonly string[]) {
  const ability = data.abilities.find((entry) => entry.name === group);
  return [
    ...sections
      .filter((body) => body.includes(`${group}. `))
      .map((body) => abilityTexts(body).get(group)),
    ability?.text,
  ]
    .map((text) => readOptions(group, text ?? ''))
    .find((list) => list.length > 1);
}

/** A habilidade que apresentava a lista fica só com a introdução. */
const introOnly = (data: RaceData, groups: readonly string[]) =>
  data.abilities.map((ability) =>
    groups.includes(ability.name)
      ? { ...ability, text: splitInline(ability.text).split(/\n- /)[0]!.trim() }
      : ability,
  );

function golem(data: RaceData, sections: readonly string[]): RaceData | null {
  const choices = GOLEM.flatMap((name) => {
    const options = findOptions(name, data, sections);
    return options ? [{ name, pick: 1, options }] : [];
  });
  // Sem as três listas a criação ficaria pela metade: deixa como está.
  if (choices.length !== GOLEM.length) return null;
  // Deslocamento base: os chassis que o mudam trazem o próprio valor.
  return { ...data, speed: 9, abilities: introOnly(data, GOLEM), choices };
}

function kallyanach(data: RaceData, sections: readonly string[]): RaceData | null {
  const options = findOptions(BLESSING, data, sections);
  if (!options) return null;
  return {
    ...data,
    attributeChoice: undefined,
    abilities: introOnly(data, [BLESSING]),
    choices: [
      {
        name: 'Bônus de atributo',
        pick: 1,
        options: [
          { name: '+2 em um atributo', attributeChoice: { count: 1, value: 2 } },
          { name: '+1 em dois atributos', attributeChoice: { count: 2, value: 1 } },
        ],
      },
      { name: BLESSING, pick: 2, options },
    ],
  };
}

/** Moreau: cada herança dá +1 num atributo e três habilidades; o +1 em dois atributos é da raça. */
function moreau(data: RaceData, sections: readonly string[]): RaceData | null {
  const own = new Set<string>();
  const options = sections
    .flatMap((body) => body.split(/^### /m).slice(1))
    .flatMap((block) => {
      const [name, ...lines] = block
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (!name || !/^Herança d[aoe]s? \p{Lu}/u.test(name)) return [];
      const start = lines.findIndex((line) => Object.keys(attributesOf(line)).length > 0);
      if (start < 0) return [];
      const rules = lines.slice(start + 1);
      // Um título depois das habilidades é outro assunto do livro.
      const end = rules.findIndex((line) => TITLE.test(line));
      const text = (end < 0 ? rules : rules.slice(0, end)).join('\n').replace(/\s+e$/, '');
      for (const line of text.split('\n')) own.add(line.split(/[.!]/)[0]!);
      const speed = SPEED.exec(text);
      return [
        {
          name,
          text: text.slice(0, 4000),
          attributes: attributesOf(lines[start]!),
          ...(speed ? { speed: Number(speed[1]!.replace(',', '.')) } : {}),
          ...(/Você é Grande/.test(text) ? { size: 'grande' } : {}),
        },
      ];
    });
  if (options.length < 2) return null;
  return {
    ...data,
    attributes: {},
    attributeChoice: { count: 2, value: 1 },
    speed: 9,
    // As habilidades das heranças ficam só na herança escolhida.
    abilities: data.abilities.filter((ability) => !own.has(ability.name)),
    choices: [{ name: 'Herança', pick: 1, options }],
  };
}

const READERS: Record<string, typeof golem> = { 'golem desperto': golem, kallyanach, moreau };

/** Dados da raça com as escolhas montadas, ou `null` se o livro já as traz ou não tem a regra. */
export function raceChoicesFromText(
  name: string,
  data: RaceData,
  sections: readonly string[],
): RaceData | null {
  const reader = READERS[name.toLowerCase()];
  return reader && data.choices.length === 0 ? reader(data, sections) : null;
}
