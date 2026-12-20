import {
  CP_ITEM_TERMS,
  buildCpCatalog,
  chromeImagePath,
  catalogGroupHelp,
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
import { CatalogChromeImage } from './chrome-image';
import { Box, eb, neon } from './ui';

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
  limit,
  fashionLimit = 0,
  showHumanity = false,
}: {
  book: CpBook;
  skip?: readonly string[];
  addLabel?: string;
  disabled?: boolean;
  onAdd: (line: CpCartLine, item: CpCatalogItem) => void;
  /** Dinheiro disponível: itens mais caros ficam desligados. */
  limit?: number;
  /** Verba de moda ainda livre (roupas e Fashionware). */
  fashionLimit?: number;
  /** Perda de Humanidade dos implantes: só a vista do mestre mostra. */
  showHumanity?: boolean;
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
  const [terms, setTerms] = useState(false);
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
      {!search && catalogGroupHelp(group) ? (
        <AppText variant="small">{catalogGroupHelp(group)}</AppText>
      ) : null}
      <Button
        compact
        variant="ghost"
        label={terms ? 'Fechar os termos' : 'Termos dos itens (SMG, CH, slots…)'}
        onPress={() => setTerms(!terms)}
      />
      {terms ? (
        <AppText variant="small">{CP_ITEM_TERMS.map((term) => `• ${term}`).join('\n')}</AppText>
      ) : null}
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
        const money = limit === undefined ? Infinity : limit + (item.fashion ? fashionLimit : 0);
        const tooExpensive = item.cost > money;
        const facts = [item.facts, item.skill && `usa ${item.skill}`, showHumanity && item.humanity]
          .filter(Boolean)
          .join(' · ');
        return (
          <Box key={itemId}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
              {item.kind === 'cp_cyberware' ? (
                <CatalogChromeImage itemKey={item.key} group={item.group} />
              ) : chromeImagePath(item.key.replace(/^gear-/, '')) ? (
                // Item avulso com o mesmo nome de um cromo (ex.: Chip de Memória): a mesma imagem.
                <CatalogChromeImage itemKey={item.key.replace(/^gear-/, '')} group="neuralware" />
              ) : null}
              <AppText style={{ flex: 1 }}>
                {item.name} · {eb(item.cost)}
              </AppText>
            </View>
            {facts ? <AppText variant="small">{facts}</AppText> : null}
            {tooExpensive ? (
              <AppText variant="small" style={{ color: neon.red }}>
                Acima do dinheiro que sobra.
              </AppText>
            ) : null}
            {open === itemId ? (
              <AppText variant="muted">
                {item.text || catalogGroupHelp(item.group) || 'O livro não traz descrição.'}
              </AppText>
            ) : null}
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
                disabled={disabled || tooExpensive}
                onPress={() =>
                  onAdd(
                    { kind: item.kind, key: item.key, quantity: 1, ...(detail ? { detail } : {}) },
                    item,
                  )
                }
              />
              <Button
                compact
                variant="ghost"
                label={open === itemId ? 'Fechar' : 'O que é'}
                onPress={() => setOpen(open === itemId ? null : itemId)}
              />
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
