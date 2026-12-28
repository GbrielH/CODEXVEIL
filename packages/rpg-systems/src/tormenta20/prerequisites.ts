import { t20AttributeLabels, type T20Attribute } from './attributes';
import { plainT20, type T20Content, type T20Item } from './content';
import { T20_SKILLS, t20SkillFromName, type T20Skill } from './skills';

/** Correções da importação do livro básico. Vazio remove um requisito de outra coluna. */
export const T20_PREREQUISITE_FIXES: Readonly<Record<string, string>> = {
  esquiva: 'Des 1',
  'estilo-de-duas-armas': 'Des 2, treinado em Luta',
  'foco-em-arma': 'proficiência com a arma',
  piqueiro: 'Estilo de Arma Longa',
  'celebrar-ritual': 'treinado em Misticismo ou Religião, 8º nível de personagem',
  'escrever-pergaminho': 'habilidade de classe Magias, treinado em Ofício (escriba)',
  'arcanista-caldeirao-do-bruxo': 'Bruxo, treinado em Ofício (alquimista)',
  'arcanista-conhecimento-magico': '',
  'arcanista-escriba-arcano': 'Mago, treinado em Ofício (escriba)',
  'arcanista-foco-vital': 'Bruxo',
  'barbaro-brado-assustador': 'treinado em Intimidação',
  'barbaro-espirito-inquebravel': 'Alma de Bronze',
  'bardo-lendas-e-historias': 'Int 1',
  'bardo-manipular-em-massa': 'Fascinar em Massa, Manipular, 10º nível de bardo',
  'cacador-bote': 'Ambidestria, 6º nível de caçador',
  'cacador-chuva-de-laminas': 'Des 4, Ambidestria, 12º nível de caçador',
  'cavaleiro-escudeiro': '',
  'cavaleiro-montaria-corajosa': 'Montaria',
  'cavaleiro-titulo':
    'Autoridade Feudal, 10º nível de cavaleiro, ter conquistado terras ou realizado um serviço para um nobre que possa se tornar seu suserano',
  'clerigo-aumento-de-atributo': '',
  'clerigo-conhecimento-magico': '',
  'druida-companheiro-animal': 'Car 1, treinado em Adestramento',
  'druida-coracao-da-selva': '',
  'druida-forma-selvagem': '',
  'guerreiro-esgrimista': 'Int 1',
  'guerreiro-golpe-pessoal': '5º nível de guerreiro',
  'inventor-ajuste-de-mira': 'Balística',
  'inventor-chutes-e-palavroes': 'Engenhoqueiro',
  'inventor-mestre-alquimista': 'Int 3, Sab 3, Alquimista Iniciado, 10º nível de inventor',
  'inventor-mestre-cuca': 'treinado em Ofício (cozinheiro)',
  'inventor-pedra-de-amolar': 'Armeiro',
  'ladino-oportunismo': '6º nível de ladino',
  'lutador-chave': 'Int 1, Lutador de Chão, 4º nível de lutador',
  'lutador-sarado': 'For 3',
  'paladino-aura-de-cura': '6° nível de paladino',
};

interface PowerSource {
  id?: string;
  key?: string;
  text?: string;
  prerequisite?: string;
}

const MARKER = /pr[eé]\s*[-‐‑–]?\s*[-‐‑–]?\s*requisitos?\s*:\s*/i;

/** Também recupera requisitos que ficaram no fim da descrição. */
export function t20PowerPrerequisite(power: PowerSource): string {
  const key = (power.key ?? power.id ?? '').split(':').at(-1) ?? '';
  if (Object.prototype.hasOwnProperty.call(T20_PREREQUISITE_FIXES, key))
    return T20_PREREQUISITE_FIXES[key]!;

  const explicit = power.prerequisite?.trim();
  if (explicit) return explicit.replace(MARKER, '').trim();

  const text = power.text ?? '';
  const marker = MARKER.exec(text);
  if (!marker) return '';
  return text
    .slice(marker.index + marker[0].length)
    .split(/\.(?:\s|$)|\n\s*\n/)[0]!
    .trim();
}

/** Evita repetir na descrição os requisitos recuperados da importação. */
export function t20PowerDescription(power: PowerSource): string {
  const text = power.text ?? '';
  const marker = MARKER.exec(text);
  return marker ? text.slice(0, marker.index).trimEnd() : text;
}

export type T20Prerequisite = { text: string } & (
  | { type: 'atributo'; attribute: T20Attribute; minimum: number }
  | { type: 'pericia'; skill: T20Skill; specialty?: string }
  | { type: 'nivel'; level: number; className?: string }
  | { type: 'poder'; name: string }
  | { type: 'um_de'; options: T20Prerequisite[] }
  | { type: 'proficiencia'; category: string }
  | { type: 'poderes_da_tormenta'; count: number }
  | { type: 'magia'; circle?: number; name?: string }
  | { type: 'devoto'; deity: string; except: string[] }
  | { type: 'outro' }
);

export interface T20PrerequisiteContext {
  attributes: Record<T20Attribute, number>;
  skills: readonly T20Skill[];
  level: number;
  powers: readonly string[];
  content?: T20Content;
  crafts?: readonly string[];
  classes?: readonly { name: string; level: number }[];
  proficiencies?: {
    weapons: readonly string[];
    armors: readonly string[];
    other?: string;
  };
  spells?: readonly { name: string; circle: number }[];
  deity?: string;
  arcanistPath?: string;
  /** Quantidade já conhecida quando o catálogo de poderes não está disponível. */
  tormentaPowers?: number;
  /** Maior círculo liberado pela progressão de uma classe. */
  maxCircle?: number;
  hasClassMagic?: boolean;
}

export interface T20PrerequisiteResult {
  missing: string[];
  confirm: string[];
}

const COUNTS: Readonly<Record<string, number>> = {
  um: 1,
  outro: 1,
  dois: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
};

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Mantém juntas as alternativas e as explicações entre parênteses. */
function splitOutside(text: string, separator: RegExp): string[] {
  const parts: string[] = [];
  let start = 0;
  let depth = 0;
  for (const match of text.matchAll(separator)) {
    const index = match.index;
    if (match[0] === '(') depth++;
    else if (match[0] === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0) {
      const part = text.slice(start, index).trim();
      if (part) parts.push(part);
      start = index + match[0].length;
    }
  }
  const last = text.slice(start).trim();
  if (last) parts.push(last);
  return parts;
}

function withSharedPrefix(first: string, next: string): string {
  if (/^treinad[oa] em /i.test(first) && t20SkillFromName(next)) return `treinado em ${next}`;
  if (/^devoto de /i.test(first) && !/^devoto de /i.test(next)) return `devoto de ${next}`;
  if (/^profici[eê]ncia (?:com|em) /i.test(first) && !/^profici[eê]ncia /i.test(next))
    return `proficiência com ${next}`;
  if (/^canalizar energia positiva$/i.test(first) && /^negativa$/i.test(next))
    return 'Canalizar Energia Negativa';
  return next;
}

function parseOne(text: string): T20Prerequisite {
  const normalized = plainT20(text);
  const other: T20Prerequisite = { type: 'outro', text };

  if (/^(ter |possuir terras|realizar |ser |qualquer poder |um poder de )/.test(normalized))
    return other;

  const alternatives = splitOutside(text, /[()]|\s+ou\s+/gi);
  if (alternatives.length > 1) {
    const first = alternatives[0]!;
    return {
      type: 'um_de',
      text,
      options: alternatives.map((part, index) =>
        parseOne(index === 0 ? part : withSharedPrefix(first, part)),
      ),
    };
  }

  const attr = /^(for|des|con|int|sab|car)\s*([+-]?\d+)$/.exec(normalized);
  if (attr)
    return {
      type: 'atributo',
      text,
      attribute: attr[1] as T20Attribute,
      minimum: Number(attr[2]),
    };

  const trained = /^treinad[oa] em (.+)$/i.exec(text);
  if (trained) {
    const skill = t20SkillFromName(trained[1]!);
    if (!skill) return other;
    const specialty = /\(([^)]+)\)/.exec(trained[1]!)?.[1]?.trim();
    return {
      type: 'pericia',
      text,
      skill,
      ...(skill === 'oficio' && specialty ? { specialty } : {}),
    };
  }

  const level = /^(\d+)\s*[º°o]?\s*n[ií]vel(?: de (.+))?$/i.exec(text);
  if (level) {
    const name = level[2]?.trim();
    return {
      type: 'nivel',
      text,
      level: Number(level[1]),
      ...(name && plainT20(name) !== 'personagem' ? { className: capitalize(name) } : {}),
    };
  }

  const proficiency = /^profici[eê]ncia (?:com|em) (.+)$/i.exec(text);
  if (proficiency) return { type: 'proficiencia', text, category: proficiency[1]! };

  const tormenta =
    /^(\d+|um|outro|dois|tres|quatro|cinco|seis|sete|oito|nove|dez)(?: outros?)? poder(?:es)? da tormenta$/.exec(
      normalized,
    );
  if (tormenta) {
    const count = COUNTS[tormenta[1]!] ?? Number(tormenta[1]);
    return { type: 'poderes_da_tormenta', text, count };
  }

  if (/^habilidade (?:de classe )?magias$/.test(normalized)) return { type: 'magia', text };

  const circle =
    /^(?:poder )?(?:lancar |conjurar )?magias?(?: de| do)? (\d+)\s*[º°o]?\s*circulo$/.exec(
      normalized,
    );
  if (circle) return { type: 'magia', text, circle: Number(circle[1]) };

  const spell = /^(?:conhecer |lançar |conjurar )?(?:a )?magia (.+)$/i.exec(text);
  if (spell && !/^magia [A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(text))
    return { type: 'magia', text, name: spell[1]! };
  if (normalized === 'dissipar magia') return { type: 'magia', text, name: text };

  const devotion = /^devot[oa] de ([^(]+?)(?:\s*\(exceto (.+)\))?$/i.exec(text);
  if (devotion)
    return {
      type: 'devoto',
      text,
      deity: devotion[1]!.trim(),
      except: devotion[2]?.split(/\s+e\s+|\s+ou\s+|,\s*/i).map(plainT20) ?? [],
    };

  if (
    /^(bruxo|mago|feiticeiro)$/.test(normalized) ||
    / com a (arma|escola|pericia) escolhida$/.test(normalized)
  )
    return other;

  const named = /^(?:o )?poder (.+)$/i.exec(text);
  if (named) return { type: 'poder', text, name: named[1]! };
  if (/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ][\p{L}\p{M}\d :/()'’–-]*$/u.test(text))
    return { type: 'poder', text, name: text };

  return other;
}

/** Separa requisitos simultâneos sem quebrar nomes como Estilo de Arma e Escudo. */
export function t20Prerequisites(text: string): T20Prerequisite[] {
  const clean = text.trim().replace(MARKER, '').replace(/\s+/g, ' ').replace(/\.$/, '');
  const result: T20Prerequisite[] = [];
  for (const part of splitOutside(clean, /[()]|[,;]/g)) {
    if (
      /^devot[oa] de /i.test(part) ||
      /^(ter |possuir terras|realizar |ser )/i.test(part) ||
      plainT20(part) === 'estilo de arma e escudo'
    ) {
      result.push(parseOne(part));
      continue;
    }
    const terms = splitOutside(part, /[()]|\s+e\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ\d]|treinad|profici)/g);
    const first = terms[0] ?? '';
    for (const [index, term] of terms.entries())
      result.push(parseOne(index === 0 ? term : withSharedPrefix(first, term)));
  }
  return result;
}

export function t20PowerBaseName(name: string): string {
  return plainT20(name.replace(/\s*\([^()]*\)\s*$/, ''));
}

function knowsPower(context: T20PrerequisiteContext, name: string): boolean {
  const key = t20PowerBaseName(name);
  return context.powers.some((owned) => {
    const actual = t20PowerBaseName(owned);
    if (actual === key || plainT20(owned) === plainT20(name)) return true;
    if (key.startsWith('musica: ') && actual === key.slice(8)) return true;
    return (
      actual === 'canalizar energia positiva/negativa' &&
      /^canalizar energia (positiva|negativa)$/.test(key)
    );
  });
}

type Status = 'ok' | 'missing' | 'confirm';

function check(value: boolean): Status {
  return value ? 'ok' : 'missing';
}

function proficiencyStatus(category: string, context: T20PrerequisiteContext): Status {
  const proficiencies = context.proficiencies;
  if (!proficiencies) return 'confirm';
  const key = plainT20(category).replace(/^(a|as|o|os) /, '');
  // Couraceiro dá proficiência com armaduras pesadas e escudos: vale para os poderes seguintes.
  const plated = context.powers.some((name) => plainT20(name) === 'couraceiro');
  const armors = [...proficiencies.armors, ...(plated ? ['pesadas', 'escudos'] : [])].map(plainT20);
  const weapons = proficiencies.weapons.map(plainT20);
  if (/^escudos?$/.test(key)) return check(armors.includes('escudos'));
  if (/^armaduras? pesadas?$/.test(key)) return check(armors.includes('pesadas'));
  if (/^armaduras? leves?$/.test(key)) return check(armors.includes('leves'));
  if (/^armas? (?:simples|marciais|marcial|exoticas?|de fogo)$/.test(key)) {
    const group = key.includes('fogo')
      ? 'fogo'
      : key.includes('exotica')
        ? 'exoticas'
        : key.includes('marci')
          ? 'marciais'
          : 'simples';
    return check(weapons.includes(group));
  }
  if (proficiencies.other && plainT20(proficiencies.other) === key) return 'ok';
  return 'confirm';
}

function magicStatus(
  requirement: Extract<T20Prerequisite, { type: 'magia' }>,
  context: T20PrerequisiteContext,
): Status {
  if (requirement.name) {
    const key = plainT20(requirement.name);
    return context.spells
      ? check(context.spells.some((spell) => plainT20(spell.name) === key))
      : 'confirm';
  }

  let circle = context.maxCircle ?? 0;
  let hasMagic = context.hasClassMagic ?? false;
  let complete = Boolean(context.classes && context.content);
  for (const entry of context.classes ?? []) {
    const klass = context.content?.classes.find(
      (candidate) => plainT20(candidate.name) === plainT20(entry.name),
    );
    if (!klass) {
      complete = false;
      continue;
    }
    if (
      klass.spellcasting ||
      klass.abilities.some(
        (ability) => ability.level <= entry.level && plainT20(ability.name) === 'magias',
      )
    )
      hasMagic = true;
    for (const [number, from] of Object.entries(klass.spellcasting?.circles ?? {}))
      if (from <= entry.level) circle = Math.max(circle, Number(number));
  }

  if (requirement.circle !== undefined) {
    const known = Math.max(0, ...(context.spells ?? []).map((spell) => spell.circle));
    if (Math.max(circle, known) >= requirement.circle) return 'ok';
    return complete || context.maxCircle !== undefined ? 'missing' : 'confirm';
  }
  if (hasMagic) return 'ok';
  return complete || context.hasClassMagic !== undefined ? 'missing' : 'confirm';
}

function statusOf(requirement: T20Prerequisite, context: T20PrerequisiteContext): Status {
  switch (requirement.type) {
    case 'atributo':
      return check(context.attributes[requirement.attribute] >= requirement.minimum);
    case 'pericia': {
      if (!context.skills.includes(requirement.skill)) return 'missing';
      if (!requirement.specialty) return 'ok';
      const crafts = context.crafts?.filter((craft) => craft.trim());
      if (!crafts?.length) return 'confirm';
      const specialty = plainT20(requirement.specialty);
      return check(
        crafts.some((craft) => {
          const name = plainT20(craft);
          return name === specialty || name === `oficio (${specialty})`;
        }),
      );
    }
    case 'nivel': {
      if (!requirement.className) return check(context.level >= requirement.level);
      if (!context.classes) return 'confirm';
      const key = plainT20(requirement.className);
      const level = context.classes
        .filter((entry) => plainT20(entry.name) === key)
        .reduce((sum, entry) => sum + entry.level, 0);
      return check(level >= requirement.level);
    }
    case 'poder': {
      if (knowsPower(context, requirement.name)) return 'ok';
      const key = t20PowerBaseName(requirement.name);
      const registered = context.content?.powers.some(
        (power) => t20PowerBaseName(power.name) === key,
      );
      if (registered === false && !/^(?:o )?poder /i.test(requirement.text)) return 'confirm';
      return 'missing';
    }
    case 'um_de': {
      const statuses = requirement.options.map((option) => statusOf(option, context));
      if (statuses.includes('ok')) return 'ok';
      return statuses.includes('confirm') ? 'confirm' : 'missing';
    }
    case 'proficiencia':
      return proficiencyStatus(requirement.category, context);
    case 'poderes_da_tormenta': {
      if (context.tormentaPowers !== undefined)
        return check(context.tormentaPowers >= requirement.count);
      if (!context.content) return 'confirm';
      const names = new Set(
        context.content.powers
          .filter((power) => power.group === 'tormenta')
          .map((power) => t20PowerBaseName(power.name)),
      );
      if (!names.size) return 'confirm';
      const owned = new Set(context.powers.map(t20PowerBaseName).filter((name) => names.has(name)));
      return check(owned.size >= requirement.count);
    }
    case 'magia':
      return magicStatus(requirement, context);
    case 'devoto': {
      if (context.deity === undefined) return 'confirm';
      const deity = plainT20(context.deity);
      if (!deity || requirement.except.includes(deity)) return 'missing';
      const wanted = plainT20(requirement.deity);
      if (['uma divindade', 'um deus', 'uma deusa'].includes(wanted)) return 'ok';
      if (wanted === 'um deus maior') {
        const registered = context.content?.deities.some((entry) => plainT20(entry.name) === deity);
        return registered ? 'ok' : 'confirm';
      }
      return check(wanted === deity);
    }
    case 'outro': {
      const key = plainT20(requirement.text);
      if (['bruxo', 'mago', 'feiticeiro'].includes(key)) {
        if (context.arcanistPath) return check(plainT20(context.arcanistPath) === key);
        if (knowsPower(context, requirement.text)) return 'ok';
        if (
          context.classes &&
          !context.classes.some((entry) => plainT20(entry.name) === 'arcanista')
        )
          return 'missing';
        return 'confirm';
      }
      if (key === 'um poder de armadilha' || key === 'qualquer poder de missa') {
        const prefix = key.includes('armadilha') ? 'armadilha' : 'missa';
        if (context.powers.some((name) => plainT20(name).startsWith(prefix))) return 'ok';
        if (context.content?.powers.some((power) => plainT20(power.name).startsWith(prefix)))
          return 'missing';
      }
      if (knowsPower(context, requirement.text)) return 'ok';
      return 'confirm';
    }
  }
}

function labelOf(requirement: T20Prerequisite): string {
  switch (requirement.type) {
    case 'atributo':
      return `${t20AttributeLabels[requirement.attribute].abbreviation} ${requirement.minimum}`;
    case 'pericia': {
      const specialty = requirement.specialty ? ` (${requirement.specialty})` : '';
      return `treinado em ${T20_SKILLS[requirement.skill].label}${specialty}`;
    }
    case 'nivel':
      return requirement.className
        ? `${requirement.className} ${requirement.level}`
        : `${requirement.level}º nível de personagem`;
    case 'poder':
      return `o poder ${requirement.name}`;
    case 'um_de':
      return requirement.options.map(labelOf).join(' ou ');
    default:
      return requirement.text;
  }
}

/** Só os requisitos verificáveis podem impedir a escolha. */
export function t20MissingPrerequisites(
  text: string,
  context: T20PrerequisiteContext,
): T20PrerequisiteResult {
  const missing = new Set<string>();
  const confirm = new Set<string>();
  for (const requirement of t20Prerequisites(text)) {
    const status = statusOf(requirement, context);
    if (status === 'missing') missing.add(`exige ${labelOf(requirement)}`);
    if (status === 'confirm') confirm.add(`confirme com o mestre: ${requirement.text}`);
  }
  return { missing: [...missing], confirm: [...confirm] };
}

export type T20CheckedPower = T20Item<'feat'> & {
  problems: string[];
  confirm: string[];
};

/** A ficha, a criação e a subida de nível usam a mesma leitura do poder. */
export function t20CheckedPower(
  power: T20Item<'feat'>,
  context: T20PrerequisiteContext,
): T20CheckedPower {
  const prerequisite = t20PowerPrerequisite(power);
  const { missing, confirm } = t20MissingPrerequisites(prerequisite, context);
  return {
    ...power,
    text: t20PowerDescription(power),
    prerequisite,
    problems: missing,
    confirm,
  };
}

export function t20PowerNotice(power: Pick<T20CheckedPower, 'problems' | 'confirm'>): string {
  return [...power.problems, ...power.confirm].join(' · ');
}
