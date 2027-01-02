import {
  CP_CHROME_EFFECTS,
  CP_DECK_ITEM,
  CP_ITEM_TERMS,
  CP_MEDICAL_HELP,
  CP_MEDICAL_SEAL,
  CP_VEHICLE_TERMS,
  bookWeapon,
  buildCpCatalog,
  cpCatalogDescription,
  cpDeckPicker,
  cpExplain,
  canBeMedical,
  catalogKindLabel,
  chromeImagePath,
  chromePurchaseCheck,
  catalogGroupHelp,
  detailForHost,
  lineCost,
  purchaseDetail,
  searchCatalog,
  suggestedDetail,
  vehicleShopFacts,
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
import { AppText, Badge } from '@/components/ui/primitives';
import { spacing } from '@/lib/theme';
import { CatalogChromeImage } from './chrome-image';
import { Box, eb, neon } from './ui';
import { VehiclePicture } from './vehicle-picture';
import { WeaponPicture } from './weapon-picture';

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
  filter,
  host,
  hideTerms = false,
}: {
  book: CpBook;
  /** Só estes itens aparecem (loja de cromo, opções de uma peça…). Use uma função estável. */
  filter?: (item: CpCatalogItem) => boolean;
  /** `id` da peça instalada: a compra entra num espaço dela, no lado dela. */
  host?: string;
  hideTerms?: boolean;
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
    () =>
      buildCpCatalog(book).filter(
        (item) => !skip.includes(item.group) && (!filter || filter(item)),
      ),
    [book, skip, filter],
  );
  const groups = useMemo(
    () =>
      [...new Map(catalog.map((item) => [item.group, item.groupLabel]))].map(([value, label]) => ({
        value,
        label: cpExplain(label.replace(/^Cyberware: /, '')),
      })),
    [catalog],
  );
  const [chosenGroup, setGroup] = useState(sections?.[0]?.groups[0] ?? 'weapon');
  const group = groups.some((item) => item.value === chosenGroup)
    ? chosenGroup
    : (groups[0]?.value ?? '');
  const [medical, setMedical] = useState<Record<string, boolean>>({});
  const pick = (value: string) => {
    setGroup(value);
    setQuery('');
    setShown(PAGE);
  };
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [details, setDetails] = useState<Record<string, string>>({});
  const [terms, setTerms] = useState(false);
  const search = query.trim();
  const found = search
    ? searchCatalog(catalog, search)
    : host
      ? catalog
      : catalog.filter((item) => item.group === group);
  const onlyVehicles = found.length > 0 && found.every((item) => item.group === 'vehicle');
  // Na loja de veículos os termos já vêm abertos; o botão fecha.
  const showTerms = !hideTerms && (onlyVehicles ? !terms : terms);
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
      ) : host ? null : (
        <PickerField label="Grupo" options={groups} value={group} onChange={pick} />
      )}
      {!search && !host && catalogGroupHelp(group) ? (
        <AppText variant="small">{cpExplain(catalogGroupHelp(group))}</AppText>
      ) : null}
      {hideTerms ? null : (
        <Button
          compact
          variant="ghost"
          label={
            showTerms
              ? 'Fechar os termos'
              : onlyVehicles
                ? 'Como ler cada veículo'
                : 'Termos dos itens (SMG, CH, slots…)'
          }
          onPress={() => setTerms(!terms)}
        />
      )}
      {showTerms ? (
        <AppText variant="small">
          {(onlyVehicles ? CP_VEHICLE_TERMS : CP_ITEM_TERMS).map((term) => `• ${term}`).join('\n')}
          {onlyVehicles
            ? '\n\nA imagem é o modelo de fábrica: toque nela para ampliar. Depois de comprar, você troca a cor e a marca na ficha, sem mudar os números.'
            : ''}
        </AppText>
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
        // Comprada por um espaço: o lado já é o da peça.
        const fixed = host && sheet ? detailForHost(sheet, book, host, item.key) : undefined;
        const isDeck = item.key === CP_DECK_ITEM;
        // Na criação o livro só vende o deck básico.
        const need = fixed || (isDeck && sections) ? null : purchaseDetail(book, item);
        const detail =
          fixed ?? details[itemId] ?? (need ? suggestedDetail(sheet, book, item) : undefined);
        const deckPicker = isDeck && need ? cpDeckPicker(detail) : null;
        const isChrome = item.kind === 'cp_cyberware';
        const asMedical = isChrome && Boolean(medical[item.key]);
        const extra = {
          ...(host ? { host } : {}),
          ...(asMedical ? { grade: 'medica' as const } : {}),
        };
        const costsMind =
          isChrome &&
          book.cyberware.some(
            (entry) =>
              entry.key === item.key && (entry.data.costsHumanity || entry.data.humanity > 0),
          );
        const money = limit === undefined ? Infinity : limit + (item.fashion ? fashionLimit : 0);
        const check =
          sheet && item.kind === 'cp_cyberware'
            ? chromePurchaseCheck(
                sheet,
                book,
                { key: item.key, ...(detail ? { detail } : {}), ...extra },
                { gm },
              )
            : null;
        const total =
          item.group === 'vehicle' || isDeck
            ? lineCost(book, {
                kind: item.kind,
                key: item.key,
                quantity: 1,
                ...(detail ? { detail } : {}),
              })
            : item.cost * (item.kind === 'cp_cyberware' && detail === 'par' ? 2 : 1);
        const tooExpensive = !asMedical && total > money;
        const isVehicle = item.group === 'vehicle';
        const vehicle = isVehicle && book.gear.find((entry) => entry.key === item.key);
        const facts = [
          item.facts,
          item.skill && `usa ${item.skill}`,
          ...(vehicle ? vehicleShopFacts(vehicle.data) : []),
        ]
          .filter(Boolean)
          .join(' · ');
        return (
          <Box key={itemId}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
              {isVehicle ? (
                <View style={{ width: 128 }}>
                  <VehiclePicture vehicle={{ key: item.key, name: item.name }} />
                </View>
              ) : item.group === 'weapon' ? (
                <WeaponPicture weapon={bookWeapon(book, item)} />
              ) : item.kind === 'cp_cyberware' ? (
                <CatalogChromeImage itemKey={item.key} group={item.group} />
              ) : chromeImagePath(item.key.replace(/^gear-/, '')) ? (
                // Item avulso com o mesmo nome de um cromo (ex.: Chip de Memória): a mesma imagem.
                <CatalogChromeImage itemKey={item.key.replace(/^gear-/, '')} group="neuralware" />
              ) : null}
              <AppText style={{ flex: 1 }}>
                {cpExplain(item.name)} ·{' '}
                {asMedical ? 'incluída no tratamento' : eb(isVehicle || isDeck ? total : item.cost)}
              </AppText>
            </View>
            <AppText
              variant="small"
              style={{ color: item.kind === 'cp_cyberware' ? neon.cyan : undefined }}
            >
              {isVehicle ? 'Veículo' : catalogKindLabel(item)}
              {check?.installed
                ? ` · Já instalado${check.installed > 1 ? ` (${check.installed})` : ''}`
                : ''}
            </AppText>
            {isChrome ? (
              <Badge
                tone={asMedical ? 'success' : costsMind ? 'danger' : 'neutral'}
                label={
                  asMedical
                    ? CP_MEDICAL_SEAL
                    : costsMind
                      ? showHumanity && item.humanity
                        ? item.humanity
                        : 'Custa Humanidade'
                      : 'Sem custo de Humanidade'
                }
              />
            ) : null}
            {facts && !asMedical ? <AppText variant="small">{cpExplain(facts)}</AppText> : null}
            {isChrome && !asMedical && CP_CHROME_EFFECTS[item.key] ? (
              <AppText variant="small">{cpExplain(CP_CHROME_EFFECTS[item.key]!.text)}</AppText>
            ) : null}
            {asMedical ? <AppText variant="small">{CP_MEDICAL_HELP}</AppText> : null}
            {check?.blocked ? (
              <AppText variant="small" style={{ color: neon.red }}>
                {cpExplain(check.blocked)}
              </AppText>
            ) : null}
            {!check?.blocked && check?.duplicate ? (
              <AppText variant="small" style={{ color: neon.cyan }}>
                {cpExplain(check.duplicate)} A compra pede confirmação.
              </AppText>
            ) : null}
            {check?.needs ? (
              <Button
                compact
                variant="ghost"
                label={`Ver ${cpExplain(check.needs.name)}`}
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
            {!asMedical &&
            !(
              isChrome &&
              CP_CHROME_EFFECTS[item.key] &&
              cpCatalogDescription(item) === cpExplain(CP_CHROME_EFFECTS[item.key]!.text)
            ) ? (
              <AppText variant="muted">
                {cpCatalogDescription(item) ||
                  cpExplain(catalogGroupHelp(item.group)) ||
                  'Sem outros efeitos ou restrições informados.'}
              </AppText>
            ) : null}
            {isChrome && canBeMedical(item.key) && !host ? (
              <PickerField
                label="Classe"
                value={asMedical ? 'medica' : 'comum'}
                options={[
                  { value: 'comum', label: 'Comum (custa Humanidade)' },
                  { value: 'medica', label: 'Médica (prótese, sem opções)' },
                ]}
                onChange={(value) => setMedical({ ...medical, [item.key]: value === 'medica' })}
              />
            ) : null}
            {need ? (
              <>
                <PickerField
                  label={need.label}
                  options={
                    deckPicker?.options ??
                    need.options.map((option) => ({
                      ...option,
                      label: cpExplain(option.label),
                    }))
                  }
                  value={detail ?? ''}
                  onChange={(value) => setDetails({ ...details, [itemId]: value })}
                />
                {deckPicker ? <AppText variant="small">{deckPicker.hint}</AppText> : null}
              </>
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
                    {
                      kind: item.kind,
                      key: item.key,
                      quantity: 1,
                      ...(detail ? { detail } : {}),
                      ...extra,
                    },
                    item,
                    check,
                  )
                }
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
