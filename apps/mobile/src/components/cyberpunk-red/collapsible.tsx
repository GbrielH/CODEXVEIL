import Storage from '@/lib/storage';
import { ChevronDown } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { AppText, Badge, Card } from '@/components/ui/primitives';
import { fonts, minTouchTarget, spacing } from '@/lib/theme';
import { neon } from './ui';

const storageKey = (characterId: string) => `codexveil:cp-abertos:${characterId}`;

function read(characterId: string): Record<string, boolean> {
  try {
    return JSON.parse(Storage.getItemSync(storageKey(characterId)) ?? '{}') as Record<
      string,
      boolean
    >;
  } catch {
    return {};
  }
}

/** Seções que a pessoa abriu, lembradas neste aparelho. Tudo começa fechado (igual ao site). */
export function useOpenSections(characterId: string) {
  const [opened, setState] = useState(() => read(characterId));
  const setOpen = (section: string, value: boolean) => {
    const next = { ...opened, [section]: value };
    setState(next);
    void Storage.setItem(storageKey(characterId), JSON.stringify(next)).catch(() => undefined);
  };
  return [opened, setOpen] as const;
}

/**
 * Card que abre com um toque. Fechado, mostra o título, um resumo e o selo "Falta preencher" quando
 * há algo obrigatório em branco (`incomplete`).
 */
export function CollapsibleCard({
  title,
  description,
  preview,
  incomplete = false,
  open,
  onToggle,
  children,
}: {
  title: string;
  description?: string;
  preview?: string;
  incomplete?: boolean;
  open: boolean;
  onToggle: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Card style={{ backgroundColor: neon.card, borderColor: neon.line, gap: spacing[3] }}>
      <Pressable
        onPress={() => onToggle(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}${incomplete ? ', falta preencher' : ''}. ${open ? 'Recolher' : 'Abrir'}`}
        hitSlop={6}
        style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing[2] }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            <AppText
              style={{
                fontFamily: fonts.sansSemiBold,
                color: neon.cyan,
                textTransform: 'uppercase',
                letterSpacing: 0.8,
              }}
            >
              {title}
            </AppText>
            {incomplete ? <Badge label="Falta preencher" tone="warning" /> : null}
          </View>
          {open && description ? <AppText variant="small">{description}</AppText> : null}
          {!open && preview ? (
            <AppText variant="small" numberOfLines={1}>
              {preview}
            </AppText>
          ) : null}
        </View>
        <ChevronDown
          size={18}
          color={neon.cyan}
          style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
        />
      </Pressable>
      {open ? children : null}
    </Card>
  );
}

/** Grupo de uma lista que abre na setinha, com a contagem sempre à vista (inventário). */
export function CollapsibleGroup({
  title,
  count,
  open,
  onToggle,
  children,
}: {
  title: string;
  count: string;
  open: boolean;
  onToggle: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <View style={{ borderWidth: 1, borderColor: neon.line, borderRadius: 8 }}>
      <Pressable
        onPress={() => onToggle(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}, ${count}. ${open ? 'Recolher' : 'Abrir'}`}
        style={{
          minHeight: minTouchTarget,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing[2],
          paddingHorizontal: spacing[3],
        }}
      >
        <AppText style={{ flex: 1, fontFamily: fonts.sansSemiBold }}>{title}</AppText>
        <AppText variant="small">{count}</AppText>
        <ChevronDown
          size={18}
          color={neon.cyan}
          style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
        />
      </Pressable>
      {open ? <View style={{ gap: spacing[2], padding: spacing[2] }}>{children}</View> : null}
    </View>
  );
}
