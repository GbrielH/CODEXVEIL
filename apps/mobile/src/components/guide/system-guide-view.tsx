import {
  GUIDE_SECTIONS,
  guideSectionLabels,
  searchGuide,
  type GuideBlock,
  type GuideCard,
  type GuideSection,
  type QuickGuide,
} from '@codexveil/rpg-systems/quick-guide';
import { ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Chip, ChipRow } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { AppText, Card } from '@/components/ui/primitives';
import { colors, fonts, radii, spacing } from '@/lib/theme';

function Block({ block }: { block: GuideBlock }) {
  if (block.type === 'texto') return <AppText variant="muted">{block.text}</AppText>;
  if (block.type === 'dica')
    return (
      <View
        style={{
          borderWidth: 1,
          borderColor: colors.lineStrong,
          borderRadius: radii.md,
          padding: spacing[3],
          backgroundColor: colors.raised,
        }}
      >
        <AppText variant="small">Dica: {block.text}</AppText>
      </View>
    );
  if (block.type === 'numeros')
    return (
      <View style={{ gap: spacing[2] }}>
        {block.title ? <AppText variant="heading">{block.title}</AppText> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
          {block.items.map((item) => (
            <View
              key={item.label}
              style={{
                flexGrow: 1,
                flexBasis: '45%',
                borderWidth: 1,
                borderColor: colors.lineStrong,
                borderRadius: radii.md,
                backgroundColor: colors.raised,
                padding: spacing[2],
              }}
            >
              <AppText
                style={{ color: colors.fgAccent, fontFamily: fonts.sansSemiBold, fontSize: 18 }}
              >
                {item.value}
              </AppText>
              <AppText variant="small">{item.label}</AppText>
            </View>
          ))}
        </View>
      </View>
    );
  if (block.type === 'tabela') {
    // Tabela larga corre para o lado; a largura de cada coluna vem do texto mais comprido dela.
    const widths = block.head.map((label, column) =>
      Math.min(
        220,
        Math.max(
          72,
          ...[label, ...block.rows.map((row) => row[column] ?? '')].map(
            (text) => text.length * 7 + 16,
          ),
        ),
      ),
    );
    const line = (cells: readonly string[], key: string, head: boolean) => (
      <View
        key={key}
        style={{
          flexDirection: 'row',
          borderTopWidth: head ? 0 : 1,
          borderTopColor: colors.line,
          backgroundColor: head ? colors.raised : undefined,
        }}
      >
        {cells.map((cell, column) => (
          <AppText
            key={column}
            variant="small"
            style={{
              width: widths[column],
              padding: spacing[2],
              ...(head || column === 0 ? { fontFamily: fonts.sansSemiBold } : {}),
              ...(column === 0 && !head ? { color: colors.fgAccent } : {}),
            }}
          >
            {cell}
          </AppText>
        ))}
      </View>
    );
    return (
      <View style={{ gap: spacing[2] }}>
        <AppText variant="heading">{block.title}</AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={{ borderWidth: 1, borderColor: colors.line, borderRadius: radii.md }}>
            {line(block.head, 'titulos', true)}
            {block.rows.map((row) => line(row, row.join('|'), false))}
          </View>
        </ScrollView>
        {block.note ? <AppText variant="small">{block.note}</AppText> : null}
      </View>
    );
  }
  return (
    <View style={{ gap: spacing[1] }}>
      {block.title ? <AppText variant="heading">{block.title}</AppText> : null}
      {block.items.map((item, index) => (
        <View key={item} style={{ flexDirection: 'row', gap: spacing[2] }}>
          <AppText variant="muted" style={{ color: colors.fgAccent, minWidth: 18 }}>
            {block.type === 'passos' ? `${index + 1}.` : '•'}
          </AppText>
          <AppText variant="muted" style={{ flex: 1 }}>
            {item}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** Guia do sistema no app: os mesmos cartões do site, um assunto por vez, com busca. */
export function SystemGuideView({ guide }: { guide: QuickGuide }) {
  const [query, setQuery] = useState('');
  const [section, setSection] = useState<GuideSection>('testes');
  const [open, setOpen] = useState<readonly string[]>([]);
  const searching = query.trim() !== '';
  const cards = searching
    ? searchGuide(guide.cards, query)
    : guide.cards.filter((entry) => entry.section === section);
  const card = (entry: GuideCard) => {
    // Sozinho no assunto (ou na busca), o cartão já abre: menos um toque no meio da sessão.
    const shown = open.includes(entry.key) !== cards.length <= (searching ? 2 : 1);
    return (
      <Card key={entry.key}>
        <Pressable
          onPress={() =>
            setOpen((current) =>
              current.includes(entry.key)
                ? current.filter((key) => key !== entry.key)
                : [...current, entry.key],
            )
          }
          accessibilityRole="button"
          accessibilityState={{ expanded: shown }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 44 }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="heading">{entry.title}</AppText>
            <AppText variant="small">{entry.summary}</AppText>
          </View>
          <ChevronDown
            size={20}
            color={colors.fgAccent}
            style={{ transform: [{ rotate: shown ? '180deg' : '0deg' }] }}
          />
        </Pressable>
        {shown ? entry.blocks.map((block, index) => <Block key={index} block={block} />) : null}
      </Card>
    );
  };
  return (
    <>
      <Field
        label="Buscar no guia"
        hint={`Ex.: ${guide.examples}`}
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setOpen([]);
        }}
      />
      {searching ? null : (
        <View accessibilityRole="radiogroup" accessibilityLabel="Assunto do guia">
          <ChipRow>
            {GUIDE_SECTIONS.map((value) => (
              <Chip
                key={value}
                label={guideSectionLabels[value]}
                selected={section === value}
                onPress={() => {
                  setSection(value);
                  setOpen([]);
                }}
              />
            ))}
          </ChipRow>
        </View>
      )}
      {cards.length ? (
        cards.map(card)
      ) : (
        <AppText variant="muted">
          Nada no guia com “{query.trim()}”. Tente uma palavra só, ou pergunte ao Tomo.
        </AppText>
      )}
      <AppText variant="small">
        Resumo escrito pelo Codexveil, com os números conferidos em: {guide.source}.
      </AppText>
    </>
  );
}
