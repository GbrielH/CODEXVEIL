'use client';

import {
  ABILITY_SCORE_METHODS,
  abilityScoreMethodLabels,
  parseDnd5eCampaignRules,
  type AbilityScoreMethod,
} from '@codexveil/rpg-systems/dnd5e';
import {
  T20_ATTRIBUTE_METHODS,
  parseT20CampaignRules,
  t20AttributeMethodLabels,
  type T20AttributeMethod,
} from '@codexveil/rpg-systems/tormenta20';
import { parseAssimilacaoCampaignRules } from '@codexveil/rpg-systems/assimilacao';
import { parseTriangleAgencyCampaignRules } from '@codexveil/rpg-systems/triangle-agency';
import {
  ORDEM2_SETTINGS,
  ordem2SettingLabels,
  parseOrdem2CampaignRules,
} from '@codexveil/rpg-systems/ordem2';
import {
  SDS_TONES,
  SDS_XP_QUESTIONS,
  parseSdsCampaignRules,
  sdsToneLabels,
} from '@codexveil/rpg-systems/som-das-seis';
import { HouseRule, SdsConsentNotice } from '@/components/som-das-seis/ui';
import type { FieldErrors } from '@codexveil/validation';
import { useId, useState } from 'react';
import { CheckboxField, SelectField, TextareaField, TextField } from '@/components/ui/field';
import { CyberpunkRulesFields } from './cyberpunk-rules-fields';
import { ReleasedBooks } from './released-books';
import { SourcebookPicker, type CampaignBookOption } from './sourcebook-picker';

export type { CampaignBookOption };

interface CampaignRulesFieldsProps {
  systemId: string;
  /** Regras atuais (JSON gravado na campanha) ou `undefined` para os padrões do sistema. */
  initial?: unknown;
  errors?: FieldErrors | undefined;
  /** Livros importados pelo mestre (para liberar na campanha). */
  books?: CampaignBookOption[];
}

/** Campos das regras de criação de personagens, conforme o sistema da campanha. */
export function CampaignRulesFields({
  systemId,
  initial,
  errors,
  books = [],
}: CampaignRulesFieldsProps) {
  if (systemId === 'som-das-seis') return <SdsRulesFields initial={initial} errors={errors} />;
  if (systemId === 'cyberpunk-red')
    return (
      <CyberpunkRulesFields
        initial={initial}
        errors={errors}
        books={books.filter((book) => book.systemId === 'cyberpunk-red')}
      />
    );
  if (systemId === 'ordem2')
    return (
      <Ordem2RulesFields
        initial={initial}
        errors={errors}
        books={books.filter((book) => book.systemId === 'ordem2')}
      />
    );
  if (systemId === 'triangle-agency')
    return (
      <TriangleAgencyRulesFields
        initial={initial}
        errors={errors}
        books={books.filter((book) => book.systemId === 'triangle-agency')}
      />
    );
  if (systemId === 'assimilacao')
    return (
      <AssimilacaoRulesFields
        initial={initial}
        errors={errors}
        books={books.filter((book) => book.systemId === 'assimilacao')}
      />
    );
  if (systemId === 'tormenta20')
    return (
      <T20RulesFields
        initial={initial}
        errors={errors}
        books={books.filter((book) => book.systemId === 'tormenta20')}
      />
    );
  if (systemId !== 'dnd5e') return null;
  return (
    <Dnd5eRulesFields
      initial={initial}
      errors={errors}
      books={books.filter((book) => book.systemId === 'dnd5e')}
    />
  );
}

/** O Som das Seis: consentimento, tom e as regras da casa que o livro deixa em aberto. */
function SdsRulesFields({
  initial,
  errors,
}: {
  initial: unknown;
  errors?: FieldErrors | undefined;
}) {
  const id = useId();
  const [rules, setRules] = useState(() => parseSdsCampaignRules(initial));
  const [extra, setExtra] = useState(() => rules.extraXpQuestions.join('\n'));
  return (
    <fieldset className="sds-theme flex flex-col gap-5 rounded-md border border-line p-4 sm:p-5">
      <legend className="eyebrow px-1">Regras da mesa · O Som das Seis</legend>
      <SdsConsentNotice />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <SelectField
          id={`${id}-tone`}
          name="rules.tone"
          label="Tom da campanha"
          value={rules.tone}
          onChange={(event) =>
            setRules({ ...rules, tone: event.target.value as typeof rules.tone })
          }
          error={errors?.['rules.tone']}
        >
          {SDS_TONES.map((tone) => (
            <option key={tone} value={tone}>
              {sdsToneLabels[tone]}
            </option>
          ))}
        </SelectField>
        <SelectField
          id={`${id}-background`}
          name="rules.backgroundPoints"
          label="Pontos de Antecedentes na criação"
          hint="Antecedentes são o que a pessoa fazia antes da história. Cada ponto de Intelecto soma mais um."
          value={String(rules.backgroundPoints)}
          onChange={(event) =>
            setRules({ ...rules, backgroundPoints: event.target.value === '5' ? 5 : 4 })
          }
          error={errors?.['rules.backgroundPoints']}
        >
          <option value="4">4 pontos (recomendado)</option>
          <option value="5">5 pontos (um a mais para escolher)</option>
        </SelectField>
        <TextField
          id={`${id}-xp`}
          name="rules.xpPerLevel"
          type="number"
          min={1}
          max={100}
          label="Experiência (XP) para subir de nível"
          hint={`Multiplica pelo nível atual: do 1º para o 2º são ${rules.xpPerLevel}; do 2º para o 3º, ${rules.xpPerLevel * 2}.`}
          value={String(rules.xpPerLevel)}
          onChange={(event) => setRules({ ...rules, xpPerLevel: Number(event.target.value) || 1 })}
          error={errors?.['rules.xpPerLevel']}
        />
      </div>
      <HouseRule>
        A cada nível, o personagem ganha uma habilidade à escolha e um ponto de atributo.
      </HouseRule>
      <TextareaField
        id={`${id}-lines`}
        name="rules.lines"
        label="Linhas: temas que ficam fora da mesa"
        hint="Assuntos que ninguém quer ver na história. Aparece para todos na Visão geral da campanha."
        rows={3}
        maxLength={2000}
        value={rules.lines}
        onChange={(event) => setRules({ ...rules, lines: event.target.value })}
        error={errors?.['rules.lines']}
      />
      <TextareaField
        id={`${id}-extra-xp`}
        name="rules.extraXpQuestions"
        label="Perguntas extras de experiência (uma por linha, até 10)"
        hint={`No fim da sessão, cada “sim” rende experiência. Já existem 5; a primeira é: ${SDS_XP_QUESTIONS[0]}`}
        rows={3}
        value={extra}
        onChange={(event) => setExtra(event.target.value)}
        error={errors?.['rules.extraXpQuestions']}
      />
    </fieldset>
  );
}

function TriangleAgencyRulesFields({
  initial,
  errors,
  books,
}: {
  initial: unknown;
  errors?: FieldErrors | undefined;
  books: CampaignBookOption[];
}) {
  const id = useId();
  const [rules, setRules] = useState(() => parseTriangleAgencyCampaignRules(initial));
  return (
    <fieldset className="flex flex-col gap-5 rounded-md border border-line p-4 sm:p-5">
      <legend className="eyebrow px-1">Políticas da Filial</legend>
      <p className="-mt-1 text-sm text-fg-muted">
        Configurações próprias de Triangle Agency para a carreira dos Agentes e a resolução de
        conflitos diretos.
      </p>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <SelectField
          id={`${id}-time`}
          name="rules.timePerMission"
          label="Tempo gasto por missão"
          hint="Tempo marca o avanço da carreira: quanto mais por missão, mais curta a campanha."
          value={String(rules.timePerMission)}
          onChange={(event) => setRules({ ...rules, timePerMission: Number(event.target.value) })}
          error={errors?.['rules.timePerMission']}
        >
          {[1, 2, 3, 4, 5].map((value) => (
            <option key={value} value={value}>
              {value} {value === 1 ? 'unidade' : 'unidades'}
              {value === 1
                ? ' (carreira de 30 missões)'
                : value === 3
                  ? ' (carreira de 10 missões)'
                  : ''}
            </option>
          ))}
        </SelectField>
        <SelectField
          id={`${id}-conflict`}
          name="rules.conflictResolution"
          label="Como decidir conflitos entre Agentes"
          hint="Usado quando dois jogadores querem coisas opostas."
          value={rules.conflictResolution}
          onChange={(event) =>
            setRules({
              ...rules,
              conflictResolution: event.target.value as typeof rules.conflictResolution,
            })
          }
        >
          <option value="dice">Dados (6 dados de 4 lados)</option>
          <option value="vote">Votação</option>
          <option value="rotating-judge">Juiz rotativo</option>
          <option value="gm">Palavra final do Diretor (o mestre)</option>
          <option value="birthday">Regra do aniversário</option>
        </SelectField>
      </div>
      <CheckboxField
        id={`${id}-veto`}
        name="rules.vetoPoints"
        label="Usar Pontos de Veto"
        description="Quem perde uma decisão recebe um ponto; com 3 pontos, a pessoa garante o que quer."
        checked={rules.vetoPoints}
        onChange={(event) => setRules({ ...rules, vetoPoints: event.target.checked })}
      />
      <ReleasedBooks
        books={books}
        selected={rules.sourcebooks}
        onChange={(sourcebooks) => setRules((current) => ({ ...current, sourcebooks }))}
        empty="A campanha funciona sem ele; com o livro, a mesa consulta o texto completo aqui."
        unreleased="Os jogadores criam os Agentes, mas não consultam o texto completo das regras aqui."
      />
    </fieldset>
  );
}

/** Ordem Paranormal 2: cenário (perícias modernas ou medievais), DT padrão e os playtests liberados. */
function Ordem2RulesFields({
  initial,
  errors,
  books,
}: {
  initial: unknown;
  errors?: FieldErrors | undefined;
  books: CampaignBookOption[];
}) {
  const id = useId();
  const [rules, setRules] = useState(() => parseOrdem2CampaignRules(initial));
  return (
    <fieldset className="flex flex-col gap-5 rounded-md border border-line p-4 sm:p-5">
      <legend className="eyebrow px-1">Regras da mesa</legend>
      <p className="-mt-1 text-sm text-fg-muted">
        A época define a lista de perícias das fichas: no mundo moderno há Tecnologia e Máquinas; na
        Idade Média, Animais e Ofício. Os nomes Alpha e Beta são das duas versões de teste do jogo.
      </p>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <SelectField
          id={`${id}-setting`}
          name="rules.setting"
          label="Época da história"
          value={rules.setting}
          onChange={(event) =>
            setRules({ ...rules, setting: event.target.value as typeof rules.setting })
          }
          error={errors?.['rules.setting']}
        >
          {ORDEM2_SETTINGS.map((setting) => (
            <option key={setting} value={setting}>
              {ordem2SettingLabels[setting]}
            </option>
          ))}
        </SelectField>
        <SelectField
          id={`${id}-dc`}
          name="rules.defaultDc"
          label="Dificuldade padrão dos testes (DT)"
          hint="DT é o número que a rolagem precisa alcançar para dar certo. Você muda em cada teste."
          value={String(rules.defaultDc)}
          onChange={(event) => setRules({ ...rules, defaultDc: Number(event.target.value) })}
          error={errors?.['rules.defaultDc']}
        >
          {[5, 6, 7, 8, 9, 10].map((value) => (
            <option key={value} value={value}>
              {value}
              {value === 7 ? ' (recomendada)' : ''}
            </option>
          ))}
        </SelectField>
      </div>
      <ReleasedBooks
        books={books}
        selected={rules.sourcebooks}
        onChange={(sourcebooks) => setRules((current) => ({ ...current, sourcebooks }))}
        empty="A campanha funciona sem ele; com o livro, você recebe as missões prontas e os jogadores, as regras."
        unreleased="Os jogadores criam os agentes, mas ficam sem o texto das regras aqui."
      />
    </fieldset>
  );
}

/** Tormenta20: nível inicial, métodos de atributos e os livros importados liberados na mesa. */
function T20RulesFields({
  initial,
  errors,
  books,
}: {
  initial: unknown;
  errors?: FieldErrors | undefined;
  books: CampaignBookOption[];
}) {
  const id = useId();
  const [rules, setRules] = useState(() => parseT20CampaignRules(initial));
  const toggleMethod = (method: T20AttributeMethod, checked: boolean) =>
    setRules((current) => ({
      ...current,
      attributeMethods: checked
        ? T20_ATTRIBUTE_METHODS.filter(
            (entry) => entry === method || current.attributeMethods.includes(entry),
          )
        : current.attributeMethods.filter((entry) => entry !== method),
    }));
  return (
    <fieldset className="flex flex-col gap-5 rounded-md border border-line p-4 sm:p-5">
      <legend className="eyebrow px-1">Criação de personagens</legend>
      <p className="-mt-1 text-sm text-fg-muted">
        Os jogadores criam os personagens num passo a passo com as regras do Tormenta20 e o conteúdo
        dos livros liberados abaixo.
      </p>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <SelectField
          id={`${id}-level`}
          name="rules.startingLevel"
          label="Nível inicial dos personagens"
          hint="O 1º nível é o começo da carreira e o mais simples para quem está aprendendo."
          value={String(rules.startingLevel)}
          onChange={(event) =>
            setRules((current) => ({ ...current, startingLevel: Number(event.target.value) }))
          }
          error={errors?.['rules.startingLevel']}
        >
          {Array.from({ length: 20 }, (_, index) => index + 1).map((level) => (
            <option key={level} value={level}>
              {level}º nível
            </option>
          ))}
        </SelectField>
        <div role="group" aria-labelledby={`${id}-methods`} className="flex flex-col gap-3">
          <p id={`${id}-methods`} className="text-sm font-medium text-fg">
            Métodos de atributos permitidos
          </p>
          {T20_ATTRIBUTE_METHODS.map((method) => (
            <CheckboxField
              key={method}
              id={`${id}-method-${method}`}
              name="rules.attributeMethods"
              value={method}
              label={t20AttributeMethodLabels[method]}
              checked={rules.attributeMethods.includes(method)}
              onChange={(event) => toggleMethod(method, event.target.checked)}
            />
          ))}
          {errors?.['rules.attributeMethods'] ? (
            <p className="text-xs font-medium text-danger" role="alert">
              {errors['rules.attributeMethods']}
            </p>
          ) : null}
        </div>
      </div>
      <ReleasedBooks
        books={books}
        selected={rules.sourcebooks}
        onChange={(sourcebooks) => setRules((current) => ({ ...current, sourcebooks }))}
        empty="Sem ele, os jogadores não conseguem criar personagens: raças, classes, origens, poderes, magias e equipamento vêm do livro."
        unreleased="Sem um livro liberado, os jogadores não têm raças, classes nem poderes para escolher."
      />
    </fieldset>
  );
}

function Dnd5eRulesFields({
  initial,
  errors,
  books,
}: {
  initial: unknown;
  errors?: FieldErrors | undefined;
  books: CampaignBookOption[];
}) {
  const id = useId();
  const [rules, setRules] = useState(() => parseDnd5eCampaignRules(initial));
  const toggleMethod = (method: AbilityScoreMethod, checked: boolean) =>
    setRules((current) => ({
      ...current,
      abilityScoreMethods: checked
        ? ABILITY_SCORE_METHODS.filter(
            (entry) => entry === method || current.abilityScoreMethods.includes(entry),
          )
        : current.abilityScoreMethods.filter((entry) => entry !== method),
    }));
  const methodsError = errors?.['rules.abilityScoreMethods'];

  return (
    <fieldset className="@container flex flex-col gap-5 rounded-md border border-line p-4 sm:p-5">
      <legend className="eyebrow px-1">Criação de personagens</legend>
      <p className="-mt-1 text-sm text-fg-muted">
        Os jogadores criam os personagens num passo a passo que segue as regras gratuitas do
        D&amp;D, os livros liberados e as escolhas abaixo.
      </p>
      {/* Em telas largas (criação da campanha), os três controles ficam lado a lado. */}
      <div className="grid gap-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)] @3xl:gap-8">
        <SelectField
          id={`${id}-level`}
          name="rules.startingLevel"
          label="Nível inicial dos personagens"
          hint="Comece no 1º nível; o 3º é bom para grupos que já conhecem o jogo."
          value={String(rules.startingLevel)}
          onChange={(event) =>
            setRules((current) => ({ ...current, startingLevel: Number(event.target.value) }))
          }
          error={errors?.['rules.startingLevel']}
          fieldClassName="sm:max-w-xs @3xl:max-w-none"
        >
          {Array.from({ length: 20 }, (_, index) => index + 1).map((level) => (
            <option key={level} value={level}>
              {level}º nível
            </option>
          ))}
        </SelectField>
        <div
          role="group"
          aria-labelledby={`${id}-methods`}
          aria-describedby={methodsError ? `${id}-methods-error` : undefined}
          className="flex flex-col gap-3"
        >
          <p id={`${id}-methods`} className="text-sm font-medium text-fg">
            Métodos de atributos permitidos
          </p>
          {ABILITY_SCORE_METHODS.map((method) => (
            <CheckboxField
              key={method}
              id={`${id}-method-${method}`}
              name="rules.abilityScoreMethods"
              value={method}
              label={abilityScoreMethodLabels[method].name}
              description={abilityScoreMethodLabels[method].description}
              checked={rules.abilityScoreMethods.includes(method)}
              onChange={(event) => toggleMethod(method, event.target.checked)}
            />
          ))}
          {methodsError ? (
            <p id={`${id}-methods-error`} className="text-xs font-medium text-danger" role="alert">
              {methodsError}
            </p>
          ) : null}
        </div>
        <CheckboxField
          id={`${id}-evil`}
          name="rules.allowEvilAlignments"
          label="Permitir personagens malignos"
          description="Tendência é o jeito de agir do personagem. O normal é não jogar com vilões; libere se a mesa quiser."
          checked={rules.allowEvilAlignments}
          onChange={(event) =>
            setRules((current) => ({ ...current, allowEvilAlignments: event.target.checked }))
          }
        />
      </div>
      <div className="border-t border-line pt-4">
        <SourcebookPicker
          books={books}
          audience="campaign"
          selected={rules.sourcebooks}
          onChange={(sourcebooks) => setRules((current) => ({ ...current, sourcebooks }))}
          fieldName="rules.sourcebooks"
          modeFieldName="rules.sourcebookMode"
        />
      </div>
    </fieldset>
  );
}

/** Assimilação RPG: Cabo de Guerra inicial, Experiência da criação, teto de Escassez e livros. */
function AssimilacaoRulesFields({
  initial,
  errors,
  books,
}: {
  initial: unknown;
  errors?: FieldErrors | undefined;
  books: CampaignBookOption[];
}) {
  const id = useId();
  const [rules, setRules] = useState(() => parseAssimilacaoCampaignRules(initial));
  return (
    <fieldset className="flex flex-col gap-5 rounded-md border border-line p-4 sm:p-5">
      <legend className="eyebrow px-1">Criação de Infectados</legend>
      <p className="-mt-1 text-sm text-fg-muted">
        Infectados são os personagens dos jogadores. Eles são criados num passo a passo, com as
        Características (mutações) dos livros liberados abaixo.
      </p>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <SelectField
          id={`${id}-det`}
          name="rules.startingDetermination"
          label="Determinação e Assimilação iniciais"
          hint="Um cabo de guerra: quando a infecção (Assimilação) sobe, a força de vontade (Determinação) cai."
          value={String(rules.startingDetermination)}
          onChange={(event) =>
            setRules((current) => ({
              ...current,
              startingDetermination: Number(event.target.value),
            }))
          }
          error={errors?.['rules.startingDetermination']}
        >
          {[9, 8, 7, 6, 5].map((level) => (
            <option key={level} value={level}>
              Determinação {level} · Assimilação {10 - level}
              {level === 9 ? ' (recomendado)' : ''}
            </option>
          ))}
        </SelectField>
        <SelectField
          id={`${id}-xp`}
          name="rules.startingExperience"
          label="Experiência na criação"
          hint="Pontos para comprar melhorias antes de começar."
          value={String(rules.startingExperience)}
          onChange={(event) =>
            setRules((current) => ({ ...current, startingExperience: Number(event.target.value) }))
          }
          error={errors?.['rules.startingExperience']}
        >
          {[7, 10, 15, 20, 30, 40].map((value) => (
            <option key={value} value={value}>
              {value} pontos{value === 7 ? ' (recomendado)' : ''}
            </option>
          ))}
        </SelectField>
        <SelectField
          id={`${id}-scarcity`}
          name="rules.scarcityCap"
          label="Itens iniciais: raridade máxima"
          hint="Escassez vai de 0 (abundante) a 6 (quase extinto). Itens acima do teto ficam fora do começo."
          value={String(rules.scarcityCap)}
          onChange={(event) =>
            setRules((current) => ({ ...current, scarcityCap: Number(event.target.value) }))
          }
          error={errors?.['rules.scarcityCap']}
        >
          {Array.from({ length: 7 }, (_, value) => (
            <option key={value} value={value}>
              Até Escassez {value}
            </option>
          ))}
        </SelectField>
      </div>
      <ReleasedBooks
        books={books}
        selected={rules.sourcebooks}
        onChange={(sourcebooks) => setRules((current) => ({ ...current, sourcebooks }))}
        empty="A campanha funciona sem ele, mas os jogadores anotam as Características à mão; com o livro, elas aparecem numa lista, junto com cartas e Artefatos."
        unreleased="Os jogadores vão anotar as Características à mão, sem a lista pronta."
      />
    </fieldset>
  );
}
