import { describe, expect, it } from 'vitest';
import { buildT20Content } from './content';
import {
  T20_ELEMENT_GROUP,
  T20_GOLEM_ELEMENTS,
  createT20Draft,
  t20DraftIssues,
  t20GolemComboError,
  t20RaceChoiceGroups,
  t20SkipsOrigin,
  type T20Draft,
} from './creation';

// Estrutura do pacote de Ameaças de Arton (Golem desperto, p. 134) e do livro básico (Golem).
const CHASSIS = ['Barro', 'Bronze', 'Carne', 'Espelhos', 'Ferro', 'Gelo Eterno', 'Pedra', 'Sucata'];
const SOURCES = ['Alquímica', 'Elemental', 'Sagrada', 'Vapor'];
const content = buildT20Content([
  {
    book: { id: 't20', name: 'Tormenta20' },
    entries: [
      {
        kind: 'feat',
        key: 'esquiva',
        name: 'Esquiva',
        data: { group: 'combate', text: '+2 na Defesa.' },
      },
      {
        kind: 'species',
        key: 'golem',
        name: 'Golem',
        data: {
          summary: '',
          attributes: { for: 2, con: 1, car: -1 },
          abilities: [
            { name: 'Chassi', text: '…' },
            { name: 'Fonte Elemental', text: '…' },
            { name: 'Propósito de Criação', text: '…' },
          ],
        },
      },
      {
        kind: 'species',
        key: 'golem-desperto',
        name: 'Golem desperto',
        data: {
          summary: '',
          attributes: { for: 1, car: -1 },
          abilities: [
            { name: 'Chassi', text: '…' },
            { name: 'Fonte de energia', text: '…' },
            { name: 'Propósito de Criação', text: '…' },
          ],
          choices: [
            { name: 'Chassi', options: CHASSIS.map((name) => ({ name, text: `${name}.` })) },
            {
              name: 'Fonte de energia',
              options: SOURCES.map((name) => ({ name, text: `${name}.` })),
            },
          ],
        },
      },
    ],
  },
]);
const basic = content.races.find((race) => race.name === 'Golem')!;
const awakened = content.races.find((race) => race.name === 'Golem desperto')!;
const power = content.powers[0]!;
const draft = (raceId: string, patch: Partial<T20Draft>): T20Draft => ({
  ...createT20Draft(),
  raceId,
  ...patch,
});
const raceMessages = (d: T20Draft) =>
  t20DraftIssues(content, d)
    .filter((issue) => issue.step === 'raca')
    .map((issue) => issue.message);

describe('Golem desperto: chassi × fonte de energia (Ameaças de Arton)', () => {
  it('bloqueia exatamente as combinações proibidas pelo livro', () => {
    const forbidden = new Set([
      'Carne|Vapor|',
      'Carne|Elemental|Água (frio)',
      'Carne|Elemental|Fogo (fogo)',
      'Gelo Eterno|Vapor|',
      'Gelo Eterno|Elemental|Fogo (fogo)',
    ]);
    for (const chassis of CHASSIS)
      for (const source of SOURCES)
        for (const element of source === 'Elemental' ? [...T20_GOLEM_ELEMENTS] : ['']) {
          const blocked = t20GolemComboError(chassis, source, element || undefined) !== null;
          expect(blocked, `${chassis} + ${source} ${element}`).toBe(
            forbidden.has(`${chassis}|${source}|${element}`),
          );
        }
  });

  it('a mensagem aparece no assistente', () => {
    const d = draft(awakened.id, {
      raceChoices: {
        Chassi: ['Carne'],
        'Fonte de energia': ['Elemental'],
        [T20_ELEMENT_GROUP]: ['Água (frio)'],
      },
      racePurposePower: power.id,
    });
    expect(raceMessages(d)).toContain('O chassi de Carne não pode usar a fonte elemental de água.');
  });

  it('a fonte Elemental pede o elemento; as outras não', () => {
    const groups = (source: string) =>
      t20RaceChoiceGroups(awakened, { raceChoices: { 'Fonte de energia': [source] } }).map(
        (group) => group.name,
      );
    expect(groups('Elemental')).toContain(T20_ELEMENT_GROUP);
    expect(groups('Alquímica')).not.toContain(T20_ELEMENT_GROUP);
    const missing = draft(awakened.id, {
      raceChoices: { Chassi: ['Ferro'], 'Fonte de energia': ['Elemental'] },
      racePurposePower: power.id,
    });
    expect(raceMessages(missing)).toContain(`Escolha: ${T20_ELEMENT_GROUP}.`);
  });
});

describe('Golem do livro básico: Fonte Elemental e Propósito de Criação no assistente', () => {
  it('pede o elemento e o poder geral', () => {
    const messages = raceMessages(draft(basic.id, {}));
    expect(messages).toContain(`Escolha: ${T20_ELEMENT_GROUP}.`);
    expect(messages).toContain('Propósito de Criação: escolha um poder geral.');
  });

  it('com as escolhas feitas, a raça não tem pendências', () => {
    const d = draft(basic.id, {
      raceChoices: { [T20_ELEMENT_GROUP]: ['Fogo (fogo)'] },
      racePurposePower: power.id,
    });
    expect(raceMessages(d)).toEqual([]);
  });
});

describe('Propósito de Criação: golem não escolhe origem', () => {
  it('a etapa de origem some e não fica pendente', () => {
    for (const race of [basic, awakened]) {
      const d = draft(race.id, { racePurposePower: power.id });
      expect(t20SkipsOrigin(content, d)).toBe(true);
      expect(t20DraftIssues(content, d).filter((issue) => issue.step === 'origem')).toEqual([]);
    }
  });

  it('uma origem deixada no rascunho (de antes de trocar a raça) é ignorada', () => {
    const d = draft(awakened.id, {
      racePurposePower: power.id,
      originId: 'origem-inexistente',
      originBenefits: ['skill:atletismo', 'power:Esquiva'],
    });
    expect(t20DraftIssues(content, d).filter((issue) => issue.step === 'origem')).toEqual([]);
  });

  it('as outras raças continuam escolhendo origem', () => {
    const other = draft('raca-qualquer', {});
    expect(t20SkipsOrigin(content, other)).toBe(false);
    expect(t20DraftIssues(content, other).some((issue) => issue.step === 'origem')).toBe(true);
  });
});
