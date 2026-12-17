/**
 * Golem desperto (Ameaças de Arton): monta as escolhas de chassi, fonte de energia e tamanho a
 * partir do texto do próprio livro importado. Pacotes antigos não trazem as opções estruturadas:
 * uns têm a lista no texto da habilidade; em outros, um leitor antigo descartou as opções e a lista
 * só existe na seção do livro. Nenhum texto do livro fica aqui, só os nomes das regras.
 */
const GROUPS = ['Chassi', 'Fonte de energia', 'Tamanho'] as const;
/** Habilidades da seção do golem: onde uma acaba e a próxima começa. */
const HEADINGS = [
  ...GROUPS,
  'Criatura Artificial',
  'Propósito de Criação',
  'Longevidade',
  'Devotos',
];
const HEADING = new RegExp(`(?<=^|[.)]\\s|\\n)(${HEADINGS.join('|')})\\. (?=\\p{Lu})`, 'gu');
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
const COUNTS: Record<string, number> = { um: 1, dois: 2, três: 3 };
const SIZES: Record<string, string> = { Pequeno: 'pequeno', Médio: 'medio', Grande: 'grande' };

interface RaceData {
  speed: number;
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

/** Texto de cada habilidade da seção do golem. */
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
  return joinLines(text)
    .split(/\n- /)
    .slice(1)
    .flatMap((item) => {
      const match = /^([^.]{1,40})\.\s*(.*)$/s.exec(item.trim());
      if (!match) return [];
      const name = match[1]!.trim();
      const body = match[2]!.trim();
      // Só a primeira frase traz os atributos ("Força +1 e Constituição +1.").
      const first = body.split('.')[0]!;
      const attributes: Record<string, number> = {};
      for (const [, label, sign, value] of first.matchAll(
        /(Força|Destreza|Constituição|Inteligência|Sabedoria|Carisma)\s*([+–-])\s*(\d)/g,
      ))
        attributes[ATTRIBUTES[label!]!] = (sign === '+' ? 1 : -1) * Number(value);
      const free = /\+(\d) em (um|dois|três) atributos?/.exec(first);
      const speed = /[Ss]eu deslocamento é (\d+(?:,\d)?)m/.exec(body);
      return [
        {
          name,
          text: `${name}. ${body}`.slice(0, 4000),
          attributes,
          ...(free
            ? { attributeChoice: { count: COUNTS[free[2]!]!, value: Number(free[1]) } }
            : {}),
          ...(speed ? { speed: Number(speed[1]!.replace(',', '.')) } : {}),
          ...(group === 'Tamanho' && SIZES[name] ? { size: SIZES[name] } : {}),
        },
      ];
    });
}

/** Dados da raça com as escolhas montadas, ou `null` se o livro já as traz ou não tem a regra. */
export function golemChoicesFromText(
  data: RaceData,
  sections: readonly string[],
): (RaceData & { choices: unknown[] }) | null {
  if (data.choices.length > 0) return null;
  const fromSections = sections
    .filter((body) => GROUPS.every((group) => body.includes(`${group}. `)))
    .map(abilityTexts);
  const choices = GROUPS.flatMap((group) => {
    const ability = data.abilities.find((entry) => entry.name === group);
    const texts = [...fromSections.map((section) => section.get(group)), ability?.text];
    const options = texts
      .map((text) => readOptions(group, text ?? ''))
      .find((list) => list.length > 1);
    return options ? [{ name: group, pick: 1, options }] : [];
  });
  // Sem as três listas a criação ficaria pela metade: deixa como está.
  if (choices.length !== GROUPS.length) return null;
  return {
    ...data,
    // Deslocamento base: os chassis que o mudam trazem o próprio valor.
    speed: 9,
    abilities: data.abilities.map((ability) =>
      (GROUPS as readonly string[]).includes(ability.name)
        ? { ...ability, text: ability.text.split(/\n- /)[0]!.trim() }
        : ability,
    ),
    choices,
  };
}
