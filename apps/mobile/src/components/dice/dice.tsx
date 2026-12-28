import { rollDice, type DiceRoll } from '@codexveil/database';
import { systemDiceDefaults } from '@codexveil/rpg-systems';
import {
  COMMON_DICE,
  DICE_ROLL_MODES,
  clipRollLabel,
  diceRollModeLabels,
  naturalCheck,
  parseDiceExpression,
  rollDiceLocally,
  type DiceRollMode,
  type DiceRollResult,
} from '@codexveil/domain';
import { ChevronDown, ChevronUp, Dices } from 'lucide-react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Button } from '@/components/ui/button';
import { CheckRow, Chip, ChipRow } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { useEffectsLevel } from '@/lib/effects';
import { getSupabase } from '@/lib/supabase';
import { colors, radii, spacing } from '@/lib/theme';
import { Dice3DThrow, loadDiceAppearance, type DiceAppearance } from './dice-3d';
import { DiceThrow } from './dice-throw';
import { holdRolls } from './roll-hold';
import { describeRoll, rollHeadline } from '@/lib/roll-display';

export interface RollRequest {
  expression: string;
  label?: string;
  mode?: DiceRollMode;
  secret?: boolean;
  /** Ataque: menor número do d20 que é crítico (19 = 19–20). */
  critRange?: number | undefined;
}

export type ShownRoll = Pick<
  DiceRollResult,
  'expression' | 'mode' | 'dice' | 'modifier' | 'total'
> & { label: string; secret: boolean; critRange?: number | undefined };

interface DiceContextValue {
  roll: (request: RollRequest) => Promise<ShownRoll | null>;
  campaignId: string | null;
}

const DiceContext = createContext<DiceContextValue | null>(null);

function fromServer(roll: DiceRoll): ShownRoll {
  return { ...roll, secret: roll.visibility === 'gm' };
}

/**
 * Rolagens do app. Em campanha, o dado é rolado no servidor e vai para o mural da mesa; sem
 * campanha, rola no aparelho. Desligado (`enabled = false`), os botões de rolar somem.
 */
export function DiceProvider({
  campaignId,
  systemId = null,
  characterId = null,
  enabled = true,
  children,
}: {
  campaignId: string | null;
  /** Diz qual é o dado de acerto (crítico e falha). */
  systemId?: string | null;
  characterId?: string | null;
  enabled?: boolean;
  children: ReactNode;
}) {
  const toast = useToast();
  const effects = useEffectsLevel();
  const [throwing, setThrowing] = useState<(ShownRoll & { key: number }) | null>(null);
  // Quem rolou só recebe o resultado quando os dados param; a ficha e o painel não o mostram antes.
  const landing = useRef<(() => void) | null>(null);
  const land = useCallback(() => {
    landing.current?.();
    landing.current = null;
  }, []);
  // Saiu da tela no meio da animação: ninguém fica esperando.
  useEffect(() => land, [land]);
  // O aviso com o resultado só aparece quando a animação termina (antes ele chegava primeiro).
  const pendingToast = useRef<(() => void) | null>(null);
  const clearThrow = useCallback(() => {
    setThrowing(null);
    land();
    pendingToast.current?.();
    pendingToast.current = null;
  }, [land]);
  // Aparência dos dados (dado do personagem ou o padrão de "Meus dados"), lida uma vez.
  const [look, setLook] = useState<DiceAppearance | null>(null);
  useEffect(() => {
    let active = true;
    loadDiceAppearance(characterId, campaignId)
      .then((next) => {
        if (active) setLook(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [characterId, campaignId]);
  const roll = useCallback(
    async (request: RollRequest): Promise<ShownRoll | null> => {
      const mode = request.mode ?? 'normal';
      let shown: ShownRoll;
      // O mural desta tela também espera (a linha chega pelo tempo real antes dos dados pararem).
      const release = holdRolls();
      try {
        if (campaignId) {
          shown = fromServer(
            await rollDice(getSupabase(), {
              campaignId,
              expression: request.expression,
              label: clipRollLabel(request.label ?? ''),
              mode,
              visibility: request.secret ? 'gm' : 'members',
              characterId,
              critRange: request.critRange,
            }),
          );
        } else {
          const local = rollDiceLocally(request.expression, mode);
          if (!local) throw new Error('Expressão de dados inválida.');
          shown = { ...local, label: request.label ?? '', secret: false };
        }
      } catch (cause) {
        release();
        toast({
          tone: 'danger',
          title: 'Os dados não foram rolados',
          description: failureMessage(cause),
        });
        return null;
      }
      shown = { ...shown, critRange: request.critRange };
      // Uma rolagem nova substitui a animação anterior (só uma por vez na tela).
      land();
      pendingToast.current?.();
      const landed = new Promise<void>((resolve) => {
        landing.current = () => {
          release();
          resolve();
        };
      });
      setThrowing({ ...shown, key: Date.now() });
      const natural = naturalCheck(shown, systemId, shown.critRange);
      pendingToast.current = () =>
        toast({
          tone:
            natural?.kind === 'critical'
              ? 'success'
              : natural?.kind === 'fumble'
                ? 'danger'
                : 'info',
          title: `${shown.label ? `${shown.label}: ` : ''}${rollHeadline(shown)}${natural?.kind === 'critical' ? ` (${natural.face} natural: crítico!)` : natural ? ` (${natural.face} natural: falha crítica)` : ''}`,
          description: `${describeRoll(shown)}${shown.mode !== 'normal' ? ` · ${diceRollModeLabels[shown.mode]}` : ''}${shown.secret ? ' · secreta' : ''}`,
        });
      await landed;
      return shown;
    },
    [campaignId, systemId, characterId, toast, land],
  );
  const value = useMemo(() => (enabled ? { roll, campaignId } : null), [enabled, roll, campaignId]);
  return (
    <DiceContext.Provider value={value}>
      {children}
      {throwing ? (
        // Dados 3D caindo pela tela no aparelho. No navegador e com os efeitos desligados, os 2D
        // (desligados, já nascem parados no resultado).
        Platform.OS === 'web' || effects === 'off' ? (
          <DiceThrow key={throwing.key} roll={throwing} systemId={systemId} onDone={clearThrow} />
        ) : (
          <Dice3DThrow
            key={throwing.key}
            roll={throwing}
            look={look}
            systemId={systemId}
            onLanded={land}
            onDone={clearThrow}
          />
        )
      ) : null}
    </DiceContext.Provider>
  );
}

export function useDice(): DiceContextValue | null {
  return useContext(DiceContext);
}

/** Toque no valor para rolar (ex.: bônus de ataque); fora de um DiceProvider, só mostra o valor. */
export function RollButton({
  expression,
  label,
  mode = 'normal',
  critRange,
  children,
  style,
}: {
  expression: string | null;
  label: string;
  mode?: DiceRollMode;
  critRange?: number | undefined;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const dice = useDice();
  const [busy, setBusy] = useState(false);
  if (!dice || !expression) return <View style={style}>{children}</View>;
  return (
    <Pressable
      disabled={busy}
      onPress={async () => {
        setBusy(true);
        await dice.roll({ expression, label, mode, critRange });
        setBusy(false);
      }}
      accessibilityRole="button"
      accessibilityLabel={`Rolar ${label} (${expression}${mode !== 'normal' ? `, ${diceRollModeLabels[mode].toLowerCase()}` : ''})`}
      hitSlop={6}
      style={({ pressed }) => [
        { borderRadius: radii.md },
        style,
        pressed && { backgroundColor: colors.hover },
        busy && { opacity: 0.6 },
      ]}
    >
      {children}
    </Pressable>
  );
}

/** Rolagem livre: perícias da ficha, dados rápidos, expressão, vantagem e rolagem secreta. */
export function DicePanel({
  isGm,
  characterName,
  skills = [],
  systemId,
}: {
  isGm: boolean;
  /** Sistema da campanha: o painel nasce no dado dele (d20, 6d4, d6…). */
  systemId?: string;
  characterName?: string | null;
  /** Perícias com o bônus somado: tocar numa monta `1d20+bônus` sozinho. */
  skills?: { label: string; bonus: number }[];
}) {
  const dice = useDice();
  const defaults = systemDiceDefaults(systemId ?? '');
  const [expression, setExpression] = useState(defaults.expression);
  const [label, setLabel] = useState('');
  const [mode, setMode] = useState<DiceRollMode>('normal');
  const [secret, setSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<ShownRoll | null>(null);
  const valid = parseDiceExpression(expression) !== null;
  const inCampaign = Boolean(dice?.campaignId);

  const [skillsOpen, setSkillsOpen] = useState(false);
  const [skillQuery, setSkillQuery] = useState('');

  const go = async (text: string, forLabel = label.trim()) => {
    if (!dice) return;
    setBusy(true);
    const shown = await dice.roll({ expression: text, label: forLabel, mode, secret });
    if (shown) setLast(shown);
    setBusy(false);
  };
  const natural = last ? naturalCheck(last, systemId) : null;

  return (
    <View style={{ gap: spacing[3] }}>
      <View style={styles.quick} accessibilityLabel="Dados rápidos">
        {COMMON_DICE.map((sides) => (
          <Button
            key={sides}
            label={`d${sides}`}
            compact
            variant="secondary"
            disabled={busy}
            onPress={() => void go(`1d${sides}`)}
            style={styles.die}
          />
        ))}
      </View>
      <Field
        label="Expressão"
        value={expression}
        onChangeText={setExpression}
        autoCapitalize="none"
        autoCorrect={false}
        error={valid ? undefined : 'Use dados como 1d20+5 (até 100 dados).'}
      />
      {skills.length ? (
        <View style={styles.skills}>
          {/* Perícias recolhidas: abrem numa lista com busca; tocar rola com o bônus da ficha. */}
          <Pressable
            onPress={() => setSkillsOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityState={{ expanded: skillsOpen }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}
          >
            <AppText style={{ flex: 1, color: colors.fg }}>
              {systemId === 'som-das-seis' ? 'Rolar Antecedente' : 'Rolar perícia'} ({skills.length}
              )
            </AppText>
            {skillsOpen ? (
              <ChevronUp size={18} color={colors.fgMuted} />
            ) : (
              <ChevronDown size={18} color={colors.fgMuted} />
            )}
          </Pressable>
          {skillsOpen ? (
            <>
              <Field
                label="Buscar perícia"
                value={skillQuery}
                onChangeText={setSkillQuery}
                autoCorrect={false}
                placeholder="Ex.: Percepção"
              />
              {skills
                .filter((skill) => plain(skill.label).includes(plain(skillQuery.trim())))
                .map((skill) => (
                  <Pressable
                    key={skill.label}
                    disabled={busy}
                    onPress={() => {
                      const text = `1d${defaults.skillDie}${skill.bonus >= 0 ? '+' : ''}${skill.bonus}`;
                      setExpression(text);
                      void go(text, skill.label);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Rolar ${skill.label}`}
                    style={({ pressed }) => [
                      styles.skillRow,
                      pressed && { backgroundColor: colors.hover },
                    ]}
                  >
                    <AppText style={{ flex: 1 }}>{skill.label}</AppText>
                    <AppText style={{ color: colors.fgAccent }}>
                      {skill.bonus >= 0 ? '+' : ''}
                      {skill.bonus}
                    </AppText>
                  </Pressable>
                ))}
            </>
          ) : null}
        </View>
      ) : null}
      <Field
        label="Para quê (opcional)"
        value={label}
        onChangeText={setLabel}
        maxLength={80}
        placeholder="Ex.: Ataque"
      />
      <ChipRow>
        {DICE_ROLL_MODES.map((option) => (
          <Chip
            key={option}
            label={diceRollModeLabels[option]}
            selected={mode === option}
            onPress={() => setMode(option)}
          />
        ))}
      </ChipRow>
      {inCampaign ? (
        <CheckRow
          label={isGm ? 'Rolagem secreta' : 'Só para o mestre'}
          description={
            isGm ? 'Só os mestres veem o resultado.' : 'Só você e o mestre veem o resultado.'
          }
          checked={secret}
          onChange={setSecret}
        />
      ) : null}
      <Button
        label={`Rolar${characterName ? ` como ${characterName}` : ''}`}
        icon={<Dices size={18} color={colors.primaryFg} />}
        loading={busy}
        disabled={!valid}
        onPress={() => void go(expression)}
      />
      {last ? (
        <View
          accessibilityLiveRegion="polite"
          style={[
            styles.result,
            natural?.kind === 'critical'
              ? { borderColor: colors.success }
              : natural?.kind === 'fumble'
                ? { borderColor: colors.danger }
                : null,
          ]}
        >
          <Animated.View
            key={`${last.total}-${last.expression}-${last.dice.map((group) => group.values.join(',')).join('|')}`}
            entering={ZoomIn.springify().damping(12)}
          >
            <AppText variant="display">{rollHeadline(last)}</AppText>
          </Animated.View>
          <View style={{ flex: 1, gap: 2 }}>
            <AppText style={{ color: colors.fg }}>{last.label || last.expression}</AppText>
            <AppText variant="small">{describeRoll(last)}</AppText>
            <AppText variant="small" style={{ color: colors.fgMuted }}>
              {last.mode !== 'normal' ? `${diceRollModeLabels[last.mode]} · ` : ''}
              {natural ? `${natural.face} natural · ` : ''}
              {inCampaign
                ? last.secret
                  ? 'Rolagem secreta'
                  : 'Visível para a mesa'
                : 'Rolagem no aparelho'}
            </AppText>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** Comparação sem acento e sem caixa (busca de perícias). */
const plain = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const styles = StyleSheet.create({
  skills: {
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
  },
  skillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: radii.md,
  },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  die: { minWidth: 56 },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    padding: spacing[3],
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.raised,
  },
});
