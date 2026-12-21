import {
  CP_ITEM_TERMS,
  buildCpCatalog,
  catalogKindLabel,
  chromeImagePath,
  chromePurchaseCheck,
  catalogGroupHelp,
  purchaseDetail,
  searchCatalog,
  suggestedDetail,
  type CpBook,
  type CpCartLine,
  type CpCatalogItem,
  type CpChromeCheck,
  type CyberpunkSheet,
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
  sheet,
  gm = false,
  sections,
}: {
  book: CpBook;
  /** Ficha (ou prévia da criação): barra cromo duplicado, sem base ou sem espaço antes de gastar. */
  sheet?: CyberpunkSheet | null;
  /** Mestre: pode instalar mesmo com o personagem em cyberpsicose (com aviso). */
  gm?: boolean;
  /** Passos guiados da loja (a criação usa `CP_SHOP_SECTIONS`). */
  sections?: readonly { title: string; groups: readonly string[] }[];
  skip?: readonly string[];
  addLabel?: string;
  disabled?: boolean;
  onAdd: (line: CpCartLine, item: CpCatalogItem, check: CpChromeCheck | null) => void;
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
  const [group, setGroup] = useState(sections?.[0]?.groups[0] ?? 'weapon');
  const pick = (value: string) => {
    setGroup(value);
    setQuery('');
    setShown(PAGE);
  };
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, string>>({});
  const [terms, setTerms] = useState(false);
  const search = query.trim();
  const found = search
    ? searchCatalog(catalog, search)
    : catalog.filter((item) => item.group === group);
  return (
    <View style={{ gap: spacing[3] }}>
      {sections ? (
        sections.map((section) => (
          <View key={section.title} style={{ gap: spacing[1] }}>
            <AppText variant="small">{section.title}</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[1] }}>
              {section.groups
                .filter((value) => groups.some((item) => item.value === value))
                .map((value) => (
                  <Button
                    key={value}
                    compact
                    variant={group === value && !search ? 'primary' : 'secondary'}
                    label={groups
                      .find((item) => item.value === value)!
                      .label.replace(/^Cyberware: /, '')}
                    onPress={() => pick(value)}
                  />
                ))}
            </View>
          </View>
        ))
      ) : (
        <PickerField label="Grupo" options={groups} value={group} onChange={pick} />
      )}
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
        hint="Vale o nome do livro ou o apelido: acelerador, garras, visão noturna, colete…"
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
        const detail = details[itemId] ?? (need ? suggestedDetail(sheet, book, item) : undefined);
        const money = limit === undefined ? Infinity : limit + (item.fashion ? fashionLimit : 0);
        const check =
          sheet && item.kind === 'cp_cyberware'
            ? chromePurchaseCheck(sheet, book, { key: item.key, detail }, { gm })
            : null;
        const tooExpensive =
          item.cost * (item.kind === 'cp_cyberware' && detail === 'par' ? 2 : 1) > money;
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
            <AppText
              variant="small"
              style={{ color: item.kind === 'cp_cyberware' ? neon.cyan : undefined }}
            >
              {catalogKindLabel(item)}
              {check?.installed
                ? ` · Já instalado${check.installed > 1 ? ` (${check.installed})` : ''}`
                : ''}
            </AppText>
            {facts ? <AppText variant="small">{facts}</AppText> : null}
            {check?.blocked ? (
              <AppText variant="small" style={{ color: neon.red }}>
                {check.blocked}
              </AppText>
            ) : null}
            {!check?.blocked && check?.duplicate ? (
              <AppText variant="small" style={{ color: neon.cyan }}>
                {check.duplicate} A compra pede confirmação.
              </AppText>
            ) : null}
            {check?.needs ? (
              <Button
                compact
                variant="ghost"
                label={`Ver ${check.needs.name}`}
                onPress={() => {
                  setQuery(check.needs!.name);
                  setShown(PAGE);
                }}
              />
            ) : null}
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
                disabled={disabled || tooExpensive || Boolean(check?.blocked)}
                onPress={() =>
                  onAdd(
                    { kind: item.kind, key: item.key, quantity: 1, ...(detail ? { detail } : {}) },
                    item,
                    check,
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
