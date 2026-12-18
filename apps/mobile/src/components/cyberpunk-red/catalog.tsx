import {
  buildCpCatalog,
  purchaseDetail,
  type CpBook,
  type CpCartLine,
  type CpCatalogItem,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { PickerField } from '@/components/ui/picker';
import { AppText } from '@/components/ui/primitives';
import { spacing } from '@/lib/theme';
import { Box, eb } from './ui';

const PAGE = 12;
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Loja do livro no app: grupo, busca e a escolha que a compra exige (igual ao site). */
export function CyberpunkCatalog({
  book,
  skip = [],
  addLabel = 'Adicionar',
  disabled = false,
  onAdd,
}: {
  book: CpBook;
  skip?: readonly string[];
  addLabel?: string;
  disabled?: boolean;
  onAdd: (line: CpCartLine, item: CpCatalogItem) => void;
}) {
  const catalog = useMemo(
    () => buildCpCatalog(book).filter((item) => !skip.includes(item.group)),
    [book, skip],
  );
  const groups = useMemo(
    () =>
      [...new Map(catalog.map((item) => [item.group, item.groupLabel]))].map(([value, label]) => ({
        value,
        label,
      })),
    [catalog],
  );
  const [group, setGroup] = useState('weapon');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, string>>({});
  const search = plain(query.trim());
  const found = catalog.filter((item) =>
    search ? plain(item.name).includes(search) : item.group === group,
  );
  return (
    <View style={{ gap: spacing[3] }}>
      <PickerField
        label="Grupo"
        options={groups}
        value={group}
        onChange={(value) => {
          setGroup(value);
          setQuery('');
          setShown(PAGE);
        }}
      />
      <Field
        label="Buscar em tudo"
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setShown(PAGE);
        }}
      />
      {found.length === 0 ? <AppText variant="muted">Nada encontrado.</AppText> : null}
      {found.slice(0, shown).map((item) => {
        const itemId = `${item.kind}:${item.key}`;
        const need = purchaseDetail(book, item);
        const detail = details[itemId] ?? need?.options[0]?.value;
        return (
          <Box key={itemId}>
            <AppText>
              {item.name} · {eb(item.cost)}
            </AppText>
            {item.facts ? <AppText variant="small">{item.facts}</AppText> : null}
            {open === itemId && item.text ? <AppText variant="muted">{item.text}</AppText> : null}
            {need ? (
              <PickerField
                label={need.label}
                options={need.options}
                value={detail ?? ''}
                onChange={(value) => setDetails({ ...details, [itemId]: value })}
              />
            ) : null}
            <View style={{ flexDirection: 'row', gap: spacing[2] }}>
              <Button
                compact
                variant="secondary"
                label={addLabel}
                accessibilityLabel={`${addLabel} ${item.name}`}
                disabled={disabled}
                onPress={() =>
                  onAdd(
                    { kind: item.kind, key: item.key, quantity: 1, ...(detail ? { detail } : {}) },
                    item,
                  )
                }
              />
              {item.text ? (
                <Button
                  compact
                  variant="ghost"
                  label={open === itemId ? 'Fechar' : 'Descrição'}
                  onPress={() => setOpen(open === itemId ? null : itemId)}
                />
              ) : null}
            </View>
          </Box>
        );
      })}
      {found.length > shown ? (
        <Button
          compact
          variant="ghost"
          label={`Mostrar mais (${found.length - shown})`}
          onPress={() => setShown(shown + PAGE)}
        />
      ) : null}
    </View>
  );
}
