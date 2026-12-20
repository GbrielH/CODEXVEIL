import Storage from 'expo-sqlite/kv-store';
import { ChevronDown } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { AppText, Badge, Card } from '@/components/ui/primitives';
import { fonts, spacing } from '@/lib/theme';
import { neon } from './ui';

const storageKey = (characterId: string) => `codexveil:cp-recolhidos:${characterId}`;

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

/** Cards recolhidos da ficha, lembrados por personagem neste aparelho (igual ao site). */
export function useCollapsed(characterId: string) {
  const [closed, setState] = useState(() => read(characterId));
  const setClosed = (section: string, value: boolean) => {
    const next = { ...closed, [section]: value };
    setState(next);
    void Storage.setItem(storageKey(characterId), JSON.stringify(next)).catch(() => undefined);
  };
  return [closed, setClosed] as const;
}

/**
 * Card que recolhe com um toque. Recolhido, mostra o título e um resumo. Card com algo obrigatório
 * faltando fica aberto (`incomplete`), para a pendência não sumir.
 */
export function CollapsibleCard({
  title,
  description,
  preview,
  incomplete = false,
  closed,
  onToggle,
  children,
}: {
  title: string;
  description?: string;
  preview?: string;
  incomplete?: boolean;
  closed: boolean;
  onToggle: (closed: boolean) => void;
  children: ReactNode;
}) {
  const open = incomplete || !closed;
  return (
    <Card style={{ backgroundColor: neon.card, borderColor: neon.line, gap: spacing[3] }}>
      <Pressable
        onPress={() => onToggle(open)}
        disabled={incomplete}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}. ${open ? 'Recolher' : 'Abrir'}`}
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
        {incomplete ? null : (
          <ChevronDown
            size={18}
            color={neon.cyan}
            style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
          />
        )}
      </Pressable>
      {open ? children : null}
    </Card>
  );
}
