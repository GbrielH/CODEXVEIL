'use client';

import { systemDiceDefaults } from '@codexveil/rpg-systems';
import { getSessionState, rollDice, type DiceRoll } from '@codexveil/database';
import {
  COMMON_DICE,
  describeDiceRoll,
  diceRollModeLabels,
  naturalCheck,
  parseDiceExpression,
  rollDiceLocally,
  type DiceRollMode,
  type DiceRollResult,
} from '@codexveil/domain';
import { Dices, EyeOff } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui/button';
import { controlClasses } from '@/components/ui/control-classes';
import { TermHint } from '@/components/ui/term-hint';
import { useToast } from '@/components/ui/toast';
import { cx } from '@/lib/cx';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useRealtimeRefresh } from '@/lib/use-realtime';
import { CampaignColorsProvider, useCampaignColors } from './campaign-colors';
import { waitRevealed } from './roll-reveal';
import { DiceTray, type TrayRoll } from './dice-tray';

export interface RollRequest {
  expression: string;
  label?: string;
  mode?: DiceRollMode;
  /** Rolagem secreta: só o mestre (e quem rolou) vê. */
  secret?: boolean;
  /** Menor resultado natural do d20 que é crítico (ataques com margem 19–20…); padrão 20. */
  critRange?: number;
}

export type ShownRoll = Pick<
  DiceRollResult,
  'expression' | 'mode' | 'dice' | 'modifier' | 'total'
> & {
  label: string;
  secret: boolean;
};

interface DiceContextValue {
  /** Rola e mostra o resultado (no mural da campanha, quando houver). */
  roll: (request: RollRequest) => Promise<ShownRoll | null>;
  campaignId: string | null;
  /** Sessão presencial com dados físicos: os dados virtuais somem e a ficha só indica o que rolar. */
  physical: boolean;
}

const DiceContext = createContext<DiceContextValue | null>(null);

function fromServer(roll: DiceRoll): ShownRoll {
  return { ...roll, secret: roll.visibility === 'gm' };
}

/**
 * Rolagens da ficha e da campanha. Em campanha, o dado é rolado no servidor e vai para o
 * mural do mestre; sem campanha, rola no próprio navegador.
 */
export function DiceProvider(props: DiceProviderProps) {
  const outer = useCampaignColors();
  if (props.campaignId && !outer) {
    return (
      <CampaignColorsProvider campaignId={props.campaignId} systemId={props.systemId}>
        <DiceProviderInner {...props} />
      </CampaignColorsProvider>
    );
  }
  return <DiceProviderInner {...props} />;
}

interface DiceProviderProps {
  campaignId: string | null;
  /** Sistema da ficha; sem ele, vale o da campanha. Diz qual dado dá crítico. */
  systemId?: string | null;
  /** Caixinha flutuante de dados; desligada nas telas que já têm a mesa grande e o mural. */
  tray?: boolean;
  characterId?: string | null;
  /** NPC do mestre: o nome dele vai no rótulo e `secret` esconde a rolagem dos jogadores. */
  speaker?: { name: string; secret: boolean } | null;
  /** Desligado: os botões de rolar somem (ex.: ficha de outro jogador). */
  enabled?: boolean;
  /**
   * Ficha dentro da campanha ("Meu personagem"): os botões continuam, mas só rolam com a sessão
   * em andamento (e sem dados presenciais); fora dela, o clique avisa que está indisponível.
   */
  sessionGate?: boolean;
  children: ReactNode;
}

function DiceProviderInner({
  campaignId,
  systemId = null,
  characterId = null,
  speaker = null,
  enabled = true,
  sessionGate = false,
  tray = true,
  children,
}: DiceProviderProps) {
  const { toast } = useToast();
  const colors = useCampaignColors();
  const needsColor = Boolean(
    campaignId && colors && colors.userId && colors.needsDice && !colors.myColor,
  );
  const [pending, setPending] = useState<TrayRoll | null>(null);
  const [physical, setPhysical] = useState(false);
  const gated = Boolean(campaignId && sessionGate);
  useEffect(() => {
    if (!gated || !campaignId) return;
    let active = true;
    getSessionState(getSupabaseBrowserClient(), campaignId)
      .then((state) => {
        if (active) setPhysical(state.playing && state.physicalDice);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [gated, campaignId]);
  useRealtimeRefresh(
    `dados-fisicos:${campaignId ?? 'nenhuma'}`,
    [{ table: 'sessions', filter: `campaign_id=eq.${campaignId ?? ''}` }],
    () => {
      if (!campaignId) return;
      void getSessionState(getSupabaseBrowserClient(), campaignId)
        .then((state) => setPhysical(state.playing && state.physicalDice))
        .catch(() => undefined);
    },
    gated,
  );

  const speakerName = speaker?.name ?? null;
  const speakerSecret = speaker?.secret ?? false;
  const roll = useCallback(
    async (request: RollRequest): Promise<ShownRoll | null> => {
      const mode = request.mode ?? 'normal';
      let shown: ShownRoll | null = null;
      let serverId: string | null = null;
      if (needsColor) {
        toast({
          tone: 'warning',
          title: 'Escolha a cor dos seus dados',
          description:
            'Sem cor não é possível rolar. Escolha na caixinha de dados no canto (o mestre escolhe primeiro).',
        });
        return null;
      }
      try {
        if (campaignId && sessionGate) {
          const session = await getSessionState(getSupabaseBrowserClient(), campaignId);
          if (!session.playing || session.physicalDice) {
            toast({
              tone: 'warning',
              title: 'Rolagem indisponível',
              description: session.playing
                ? 'Esta sessão usa dados presenciais: role na mesa.'
                : 'A sessão ainda não começou. Para testar, role na página da ficha (Personagens).',
            });
            return null;
          }
        }
        if (campaignId) {
          const row = await rollDice(getSupabaseBrowserClient(), {
            campaignId,
            expression: request.expression,
            label: speakerName
              ? `${speakerName}: ${request.label ?? 'rolagem'}`
              : (request.label ?? ''),
            mode,
            visibility: request.secret || speakerSecret ? 'gm' : 'members',
            characterId,
            critRange: request.critRange,
          });
          serverId = row.id;
          shown = fromServer(row);
        } else {
          const local = rollDiceLocally(request.expression, mode);
          if (!local) throw new Error('Expressão de dados inválida.');
          shown = { ...local, label: request.label ?? '', secret: false };
        }
      } catch (error) {
        toast({
          tone: 'danger',
          title: 'Os dados não foram rolados',
          description: failureMessage(error, 'Confira a expressão e tente de novo.'),
        });
        return null;
      }
      // Vai para a caixinha de dados 3D no canto (com fila curta se chegarem várias).
      // A chave é o id da rolagem: o mural esconde o resultado até os dados pararem.
      const key = serverId ?? `local-${Date.now()}`;
      setPending({
        key,
        roll: shown,
        rollerName: 'Você',
        userId: null,
        characterId,
        secret: shown.secret,
        critRange: request.critRange ?? 20,
      });
      // O resultado (balão, cartão e mural) só aparece quando os dados 3D param.
      // Sem a caixinha, só a mesa grande mostra os dados, e ela não mostra as rolagens secretas.
      await waitRevealed(key, shown.secret);
      return shown;
    },
    [campaignId, characterId, speakerName, speakerSecret, sessionGate, toast, needsColor],
  );

  const value = useMemo(
    () => (enabled ? { roll, campaignId, physical } : null),
    [roll, campaignId, enabled, physical],
  );
  return (
    <DiceContext.Provider value={value}>
      {children}
      {enabled && tray ? (
        <DiceTray campaignId={campaignId} systemId={systemId} pending={pending} />
      ) : null}
    </DiceContext.Provider>
  );
}

/** Rolador da ficha/campanha; `null` fora de um DiceProvider. */
export function useDice(): DiceContextValue | null {
  return useContext(DiceContext);
}

/** Botão compacto que rola uma expressão pronta (ex.: ataque "1d20+5"). */
export function RollButton({
  expression,
  label,
  mode = 'normal',
  children,
  className,
  title,
  critRange,
}: {
  expression: string | null;
  label: string;
  /** Ataques: margem de crítico da arma, para a animação de crítico. */
  critRange?: number;
  /** Vantagem/desvantagem já decidida pelas condições ativas. */
  mode?: DiceRollMode;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  const dice = useDice();
  const [busy, setBusy] = useState(false);
  // Sem dados disponíveis: só o conteúdo, mas com a mesma caixa (cartões inteiros clicáveis não se desmontam).
  if (!dice || !expression)
    return className ? <span className={className}>{children}</span> : <>{children}</>;
  // Dados físicos: sem botão de rolar; só a indicação do dado a rolar na mesa.
  if (dice.physical) {
    return (
      <span
        className={cx('inline-flex items-center gap-1', className)}
        title={`Role na mesa: ${expression}`}
      >
        {children}
        <span className="rounded border border-amber-400/40 px-1 text-[11px] text-amber-300">
          🎲 {expression}
          {mode !== 'normal' ? ` (${diceRollModeLabels[mode].toLowerCase()})` : ''}
        </span>
      </span>
    );
  }
  return (
    <button
      type="button"
      disabled={busy}
      title={
        title ??
        `Rolar ${expression}${mode !== 'normal' ? ` com ${diceRollModeLabels[mode].toLowerCase()}` : ''}`
      }
      aria-label={`Rolar ${label} (${expression}${mode !== 'normal' ? `, ${diceRollModeLabels[mode].toLowerCase()}` : ''})`}
      onClick={async () => {
        setBusy(true);
        await dice.roll({ expression, label, mode, critRange });
        setBusy(false);
      }}
      className={cx(
        'rounded-md transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-parchment-300 disabled:opacity-60',
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Painel de rolagem livre: dados rápidos, expressão, vantagem e rolagem secreta. */
export function DicePanel({
  isGm,
  characterName,
  skills = [],
  attributes = [],
  systemId,
}: {
  isGm: boolean;
  /** Sistema da campanha: o painel nasce no dado dele (d20, 6d4, d6…). */
  systemId?: string;
  characterName?: string | null;
  /** Perícias da ficha com o bônus somado: escolher uma monta "1d20+bônus" sozinho. */
  skills?: { label: string; bonus: number; attribute?: string }[];
  /** Atributos da ficha com o modificador da rolagem (escolha um). */
  attributes?: { label: string; bonus: number }[];
}) {
  const dice = useDice();
  const colors = useCampaignColors();
  const id = useId();
  const defaults = systemDiceDefaults(systemId ?? '');
  const [expression, setExpression] = useState(defaults.expression);
  const [label, setLabel] = useState('');
  const [mode, setMode] = useState<DiceRollMode>('normal');
  const [secret, setSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<ShownRoll | null>(null);
  const [die, setDie] = useState(defaults.skillDie);
  const [attribute, setAttribute] = useState('');
  const valid = parseDiceExpression(expression) !== null;
  // Só os sistemas de d20 têm vantagem; nos outros a escolha não faria nada.
  const hasAdvantage = systemDiceDefaults(systemId ?? colors?.systemId ?? '').skillDie === 20;

  // Monta a expressão com o dado, o atributo e a perícia escolhidos. A perícia já inclui o
  // atributo padrão dela; escolher outro atributo troca um pelo outro (quando o mestre pede
  // "Conhecimento com Constituição"). Sem perícia, vale só o atributo. Dá para editar depois.
  const compose = (sides: number, attributeLabel: string, skillLabel: string) => {
    const skill = skills.find((entry) => entry.label === skillLabel);
    const chosen = attributes.find((entry) => entry.label === attributeLabel);
    const standard = skill?.attribute
      ? attributes.find((entry) => entry.label === skill.attribute)
      : undefined;
    const bonus = skill
      ? chosen && standard && chosen.label !== standard.label
        ? skill.bonus - standard.bonus + chosen.bonus
        : skill.bonus
      : (chosen?.bonus ?? 0);
    setExpression(`1d${sides}${bonus === 0 ? '' : bonus > 0 ? `+${bonus}` : bonus}`);
  };
  const inCampaign = Boolean(dice?.campaignId);

  const go = async (text: string) => {
    if (!dice) return;
    setBusy(true);
    const skillAttribute = skills.find((entry) => entry.label === label)?.attribute;
    const rollLabel = label.trim()
      ? attribute && skillAttribute && attribute !== skillAttribute
        ? `${label.trim()} (${attribute})`
        : label.trim()
      : attribute;
    const shown = await dice.roll({ expression: text, label: rollLabel, mode, secret });
    if (shown) setLast(shown);
    setBusy(false);
  };

  const natural = last ? naturalCheck(last, systemId ?? colors?.systemId) : null;

  return (
    <div className="flex flex-col gap-4">
      <p id={`${id}-dice`} className="-mb-2 text-sm font-medium">
        Escolha o dado{' '}
        <span className="font-normal text-fg-muted">
          (ainda não rola; o número é a quantidade de lados)
        </span>
      </p>
      <div className="grid grid-cols-7 gap-1.5" role="group" aria-labelledby={`${id}-dice`}>
        {COMMON_DICE.map((sides) => (
          <button
            key={sides}
            type="button"
            disabled={busy}
            aria-pressed={die === sides}
            onClick={() => {
              setDie(sides);
              compose(sides, attribute, label);
            }}
            title={`Preparar um dado de ${sides} lados`}
            className={cx(
              'tabular flex h-11 items-center justify-center rounded-lg border font-display text-sm transition-colors hover:border-parchment-300/60 hover:bg-hover hover:text-fg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-parchment-300 disabled:opacity-60',
              die === sides
                ? 'border-parchment-300/70 bg-parchment-200/15 text-fg-accent'
                : 'border-line bg-raised text-fg',
            )}
          >
            d{sides}
          </button>
        ))}
      </div>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) void go(expression);
        }}
      >
        <div className="flex flex-col gap-3">
          {attributes.length ? (
            <div className="flex flex-col gap-1.5">
              <span
                id={`${id}-attribute`}
                className="flex items-baseline justify-between text-sm font-medium"
              >
                <span>
                  Atributo <span className="font-normal text-fg-muted">(opcional)</span>
                </span>
                {attribute ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAttribute('');
                      compose(die, '', label);
                    }}
                    className="text-xs font-normal text-fg-muted underline-offset-2 hover:text-fg hover:underline"
                  >
                    Limpar
                  </button>
                ) : null}
              </span>
              <div
                role="radiogroup"
                aria-labelledby={`${id}-attribute`}
                className="grid grid-cols-3 gap-1 rounded-lg border border-line p-1"
              >
                {attributes.map((entry) => {
                  const selected = entry.label === attribute;
                  return (
                    <button
                      key={entry.label}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        const next = selected ? '' : entry.label;
                        setAttribute(next);
                        compose(die, next, label);
                      }}
                      className={cx(
                        'flex min-w-0 items-center justify-between gap-1 rounded-md px-2 py-1.5 text-left text-xs transition-colors',
                        selected
                          ? 'bg-parchment-200/10 text-fg-accent ring-1 ring-parchment-300/60'
                          : 'text-fg-secondary hover:bg-hover hover:text-fg',
                      )}
                    >
                      <span className="min-w-0 break-words">{entry.label}</span>
                      <span className="tabular shrink-0 font-mono">
                        {entry.bonus >= 0 ? '+' : ''}
                        {entry.bonus}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
          <div className="flex flex-col gap-1.5">
            {skills.length ? (
              <span
                id={`${id}-label`}
                className="flex items-baseline justify-between text-sm font-medium"
              >
                <span>
                  Perícia <span className="font-normal text-fg-muted">(opcional)</span>
                </span>
                {skills.some((skill) => skill.label === label) ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLabel('');
                      compose(die, attribute, '');
                    }}
                    className="text-xs font-normal text-fg-muted underline-offset-2 hover:text-fg hover:underline"
                  >
                    Limpar
                  </button>
                ) : null}
              </span>
            ) : (
              <label htmlFor={`${id}-label`} className="text-sm font-medium">
                Para quê <span className="font-normal text-fg-muted">(opcional)</span>
              </label>
            )}
            {skills.length ? (
              <div
                role="radiogroup"
                aria-labelledby={`${id}-label`}
                className="grid max-h-60 grid-cols-2 gap-1 overflow-y-auto rounded-lg border border-line p-1"
              >
                {skills.map((skill) => {
                  const selected = skill.label === label;
                  return (
                    <button
                      key={skill.label}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        // A perícia já soma o bônus da ficha (atributo + treino/proficiência).
                        const next = selected ? '' : skill.label;
                        setLabel(next);
                        compose(die, attribute, next);
                      }}
                      className={cx(
                        'flex min-w-0 items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors',
                        selected
                          ? 'bg-parchment-200/10 text-fg-accent ring-1 ring-parchment-300/60'
                          : 'text-fg-secondary hover:bg-hover hover:text-fg',
                      )}
                    >
                      <span className="min-w-0 break-words">{skill.label}</span>
                      <span
                        className={cx(
                          'tabular shrink-0 font-mono text-xs',
                          skill.bonus > 0 ? 'text-fg' : 'text-fg-muted',
                          selected && 'text-fg-accent',
                        )}
                      >
                        {skill.bonus >= 0 ? '+' : ''}
                        {skill.bonus}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <input
                id={`${id}-label`}
                value={label}
                maxLength={80}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="Ex.: Percepção, Ataque com espada"
                className={controlClasses(false, 'h-11 text-sm')}
              />
            )}
          </div>
        </div>
        {hasAdvantage ? (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span id={`${id}-mode`} className="text-sm font-medium">
                Vantagem ou desvantagem
              </span>
              <TermHint term="Vantagem e desvantagem">
                O dado de 20 lados é rolado duas vezes. Com vantagem vale o maior; com desvantagem,
                o menor. Use quando o mestre disser que a situação ajuda ou atrapalha; senão, deixe
                em Normal.
              </TermHint>
            </div>
            <div
              className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-raised p-1"
              role="radiogroup"
              aria-labelledby={`${id}-mode`}
            >
              {(['disadvantage', 'normal', 'advantage'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={mode === option}
                  onClick={() => setMode(option)}
                  className={cx(
                    'min-h-11 rounded-md px-2 text-sm transition-colors',
                    mode === option
                      ? 'bg-parchment-200/15 text-fg-accent ring-1 ring-parchment-300/60'
                      : 'text-fg-secondary hover:bg-hover hover:text-fg',
                  )}
                >
                  {diceRollModeLabels[option]}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <label htmlFor={`${id}-expression`} className="text-sm font-medium">
              O que vai ser rolado
            </label>
            <TermHint term="Como ler 2d6+3">
              O número antes do “d” é quantos dados, o de depois é quantos lados cada um tem, e o
              resto é somado no fim. 2d6+3 são dois dados de seis lados, mais 3.
            </TermHint>
          </div>
          <input
            id={`${id}-expression`}
            value={expression}
            onChange={(event) => setExpression(event.target.value)}
            placeholder="Ex.: 2d6+3"
            autoComplete="off"
            aria-invalid={valid ? undefined : true}
            aria-describedby={`${id}-expression-hint`}
            className={controlClasses(!valid, 'h-11 font-mono text-sm')}
          />
          <p id={`${id}-expression-hint`} className="text-xs text-fg-muted">
            {valid
              ? 'Preenchido pelas escolhas acima. Pode mudar à mão: 1d20+5, 2d6+1d4+3, d100.'
              : 'Não entendi. Escreva como 1d20+5 (até 100 dados).'}
          </p>
        </div>
        <div className="flex flex-col gap-3">
          {inCampaign ? (
            <label className="flex min-h-11 items-center gap-2 text-sm text-fg-secondary">
              <input
                type="checkbox"
                checked={secret}
                onChange={(event) => setSecret(event.target.checked)}
                className="h-4 w-4 accent-wine-500"
              />
              <EyeOff className="h-4 w-4" aria-hidden="true" />
              {isGm ? 'Secreta (só mestres)' : 'Só para o mestre'}
            </label>
          ) : null}
          <Button
            type="submit"
            loading={busy}
            disabled={!valid}
            className="w-full"
            icon={<Dices className="h-4 w-4" aria-hidden="true" />}
          >
            Rolar{characterName ? ` como ${characterName}` : ''}
          </Button>
        </div>
      </form>
      {last ? (
        <output
          aria-live="polite"
          className={cx(
            'flex items-center gap-4 rounded-lg border px-4 py-3',
            natural?.kind === 'critical'
              ? 'border-verdigris-400/60 bg-success-bg'
              : natural?.kind === 'fumble'
                ? 'border-ember-400/60 bg-danger-bg'
                : 'border-line-strong bg-raised',
          )}
        >
          <span
            key={`${last.total}-${last.expression}-${describeDiceRoll(last)}`}
            className={cx(
              'tabular animate-pop font-display text-4xl',
              natural?.kind === 'critical'
                ? 'text-verdigris-300'
                : natural?.kind === 'fumble'
                  ? 'text-ember-300'
                  : 'text-fg-accent',
            )}
          >
            {last.total}
          </span>
          <span className="min-w-0 text-sm">
            <span className="block font-medium text-fg">{last.label || last.expression}</span>
            <span className="block text-fg-secondary">{describeDiceRoll(last)}</span>
            <span className="block text-xs text-fg-muted">
              {last.mode !== 'normal' ? `${diceRollModeLabels[last.mode]} · ` : ''}
              {natural ? `${natural.face} natural · ` : ''}
              {inCampaign
                ? last.secret
                  ? 'Rolagem secreta'
                  : 'Visível para a mesa'
                : 'Rolagem local (sem campanha)'}
            </span>
          </span>
        </output>
      ) : null}
    </div>
  );
}
