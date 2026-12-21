import type { CharacterResource } from '@codexveil/database';
import type { TrackOperation } from '@codexveil/domain';
import type {
  CpBook,
  CpDerived,
  CpRoller,
  CpSheetTab,
  CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { AppText, Card } from '@/components/ui/primitives';
import { fonts, spacing } from '@/lib/theme';
import { GlitchTitle } from './glitch';
import { neon } from './neon';
import type { CpCheckEntry } from './play-tab';

export { neon };

export const eb = (value: number) => `${value.toLocaleString('pt-BR')}eb`;

/** O que cada seção da ficha recebe: dados, permissões e as ações que gravam (igual ao site). */
export interface CpMobileApi {
  /** Nome do personagem (para o prompt de imagem). */
  name: string;
  characterId: string;
  sheet: CyberpunkSheet;
  derived: CpDerived;
  book: CpBook;
  hp: number;
  luck: CharacterResource | null;
  canPlay: boolean;
  canEdit: boolean;
  busy: boolean;
  roll: CpRoller;
  /** Só o mestre da campanha vê os números de Humanidade. */
  showHumanity: boolean;
  /** Rolagem que o jogador não vê (Humanidade): secreta para o mestre, local para o jogador. */
  hiddenRoll: CpRoller;
  update: (change: (current: CyberpunkSheet) => CyberpunkSheet) => Promise<boolean>;
  adjust: (key: 'pv' | 'sorte', operation: TrackOperation, value: number) => Promise<void>;
  run: (action: () => Promise<void>) => Promise<void>;
  notify: (tone: 'success' | 'warning', title: string, description?: string) => void;
  /** Rolagens feitas nesta ficha enquanto ela está aberta (mais nova primeiro). */
  checks: CpCheckEntry[];
  record: (entry: CpCheckEntry) => void;
  clearChecks: () => void;
  /** Lê de novo a ficha e as trilhas, depois de uma mudança feita direto no banco. */
  refresh: () => Promise<void>;
  /** Leva para outra aba da ficha (cada informação tem uma aba dona). */
  goTo: (tab: CpSheetTab) => void;
}

export function NeonCard({
  title,
  description,
  children,
}: {
  title?: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <Card style={{ backgroundColor: neon.card, borderColor: neon.line, gap: spacing[3] }}>
      {title ? (
        <View style={{ gap: 2 }}>
          <GlitchTitle>
            <AppText
              accessibilityRole="header"
              style={{
                fontFamily: fonts.sansSemiBold,
                color: neon.cyan,
                textTransform: 'uppercase',
                letterSpacing: 0.8,
              }}
            >
              {title}
            </AppText>
          </GlitchTitle>
          {description ? <AppText variant="small">{description}</AppText> : null}
        </View>
      ) : null}
      {children}
    </Card>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[
        { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2] },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Linha com borda para itens de lista. */
export function Box({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        gap: spacing[2],
        padding: spacing[3],
        borderWidth: 1,
        borderColor: neon.line,
        borderRadius: 8,
        backgroundColor: neon.sunken,
      }}
    >
      {children}
    </View>
  );
}

export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={{
        minWidth: 62,
        flexGrow: 1,
        alignItems: 'center',
        padding: spacing[2],
        borderWidth: 1,
        borderColor: neon.line,
        borderRadius: 8,
        backgroundColor: neon.sunken,
      }}
    >
      <AppText variant="small">{label}</AppText>
      <AppText style={{ fontFamily: fonts.sansSemiBold }}>{value}</AppText>
    </View>
  );
}

/** Menos e mais, com o valor no meio. */
export function Stepper({
  label,
  value,
  min = 0,
  max,
  onChange,
  disabled = false,
  step = 1,
  showLabel = true,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  step?: number;
  showLabel?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing[2],
      }}
    >
      {showLabel ? <AppText style={{ flex: 1, fontSize: 14 }}>{label}</AppText> : null}
      <Row style={{ flexWrap: 'nowrap' }}>
        <Button
          compact
          variant="secondary"
          label="−"
          accessibilityLabel={`Diminuir ${label}`}
          disabled={disabled || value <= min}
          onPress={() => onChange(Math.max(min, value - step))}
        />
        <AppText
          accessibilityLiveRegion="polite"
          style={{ minWidth: 34, textAlign: 'center', fontFamily: fonts.sansSemiBold }}
        >
          {value}
        </AppText>
        <Button
          compact
          variant="secondary"
          label="+"
          accessibilityLabel={`Aumentar ${label}`}
          disabled={disabled || value >= max}
          onPress={() => onChange(Math.min(max, value + step))}
        />
      </Row>
    </View>
  );
}

/** Texto que grava ao sair do campo, e só se mudou. */
export function SavedField({
  label,
  value,
  max,
  onSave,
  disabled,
  multiline = false,
}: {
  label: string;
  value: string;
  max: number;
  onSave: (value: string) => void;
  disabled: boolean;
  multiline?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Field
      label={label}
      value={draft ?? value}
      maxLength={max}
      multiline={multiline}
      editable={!disabled}
      onChangeText={setDraft}
      onBlur={() => {
        if (draft !== null && draft !== value) onSave(draft);
        setDraft(null);
      }}
    />
  );
}

/** Número digitado; grava ao sair do campo. */
export function SavedNumberField({
  label,
  value,
  min = 0,
  max,
  onSave,
  disabled = false,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  onSave: (value: number) => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Field
      label={label}
      keyboardType="number-pad"
      value={draft ?? String(value)}
      editable={!disabled}
      onChangeText={setDraft}
      onBlur={() => {
        const next = Math.min(max, Math.max(min, Math.trunc(Number(draft))));
        if (draft?.trim() && Number.isFinite(next) && next !== value) onSave(next);
        setDraft(null);
      }}
    />
  );
}
