import { ChevronDown, ChevronRight, ChevronUp } from 'lucide-react-native';
import { Children, isValidElement, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, fonts, radii, spacing } from '@/lib/theme';
import { AppText } from './primitives';
import { cyberpunkSurface, useSystemTheme } from './system-theme';

/** Cores das superfícies no tema da tela (fantasia ou Cyberpunk). */
export function useSurface() {
  const cyberpunk = useSystemTheme() === 'cyberpunk';
  return {
    cyberpunk,
    card: cyberpunk ? cyberpunkSurface.card : colors.card,
    line: cyberpunk ? cyberpunkSurface.line : colors.line,
    pressed: cyberpunk ? '#221A2A' : colors.hover,
    icon: cyberpunk ? cyberpunkSurface.cyan : colors.fgBrand,
    text: cyberpunk ? '#EEF6F8' : colors.fg,
    radius: cyberpunk ? radii.md : radii.xl,
  };
}

/** Título de seção em letra normal, com ação opcional à direita. */
export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.title}>
      <AppText variant="heading" accessibilityRole="header" style={{ flex: 1 }}>
        {title}
      </AppText>
      {action}
    </View>
  );
}

/** Painel único com várias linhas separadas por um fio, em vez de um cartão para cada linha. */
export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const surface = useSurface();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View
      style={[
        styles.panel,
        {
          backgroundColor: surface.card,
          borderColor: surface.line,
          borderRadius: surface.radius,
        },
        style,
      ]}
    >
      {rows.map((row, index) => (
        <View
          key={isValidElement(row) && row.key !== null ? row.key : index}
          style={index > 0 && { borderTopWidth: 1, borderTopColor: surface.line }}
        >
          {row}
        </View>
      ))}
    </View>
  );
}

/** Linha de um painel: ícone ou retrato, nome, uma linha de explicação e seta quando abre algo. */
export function PanelRow({
  icon,
  title,
  subtitle,
  trailing,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  children,
}: {
  icon?: ReactNode;
  title: string;
  subtitle?: string | undefined;
  trailing?: ReactNode;
  onPress?: (() => void) | undefined;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Conteúdo extra embaixo do texto (barra de vida, condições). */
  children?: ReactNode;
}) {
  const surface = useSurface();
  const body = (
    <>
      <View style={styles.rowTop}>
        {icon ? <View style={styles.rowIcon}>{icon}</View> : null}
        <View style={{ flex: 1, gap: 1 }}>
          <AppText style={[styles.rowTitle, { color: surface.text }]} numberOfLines={2}>
            {title}
          </AppText>
          {subtitle ? <AppText variant="muted">{subtitle}</AppText> : null}
        </View>
        {trailing}
        {onPress && !trailing ? (
          <ChevronRight
            size={18}
            color={surface.cyberpunk ? cyberpunkSurface.cyan : colors.fgSubtle}
          />
        ) : null}
      </View>
      {children}
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [title, subtitle].filter(Boolean).join('. ')}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: surface.pressed }]}
    >
      {body}
    </Pressable>
  );
}

/** Linha de painel que abre o próprio conteúdo embaixo (consulta eventual). */
export function PanelFold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const surface = useSurface();
  const Arrow = open ? ChevronUp : ChevronDown;
  return (
    <View>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={title}
        style={({ pressed }) => [
          styles.row,
          styles.rowTop,
          pressed && { backgroundColor: surface.pressed },
        ]}
      >
        <AppText style={[styles.rowTitle, { flex: 1, color: surface.text }]}>{title}</AppText>
        <Arrow size={18} color={surface.cyberpunk ? cyberpunkSurface.cyan : colors.fgMuted} />
      </Pressable>
      {open ? <View style={styles.fold}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    marginBottom: -spacing[1],
  },
  panel: { borderWidth: 1, overflow: 'hidden' },
  row: { minHeight: 56, justifyContent: 'center', gap: spacing[2], padding: 14 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  rowIcon: { alignItems: 'center', justifyContent: 'center', minWidth: 24 },
  rowTitle: { fontFamily: fonts.sansSemiBold, fontSize: 15, lineHeight: 21 },
  fold: { gap: spacing[3], paddingHorizontal: 14, paddingBottom: 14 },
});
