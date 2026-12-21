import {
  CP_CHROME_WARNING,
  CP_GEAR_TYPES,
  CP_QUALITIES,
  buyItem,
  chromeConfirmCopy,
  chromeLook,
  cpGearTypeLabels,
  cpQualityLabels,
  findCpSkill,
  humanitySign,
  purchaseCost,
  withPieceSide,
  type CpQuality,
  type CyberpunkSheet,
  type CpCyberware,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { PickerField } from '@/components/ui/picker';
import { AppText } from '@/components/ui/primitives';
import { fonts, spacing } from '@/lib/theme';
import { CyberpunkCatalog } from './catalog';
import { ChromePromptCard } from './chrome-image';
import { Box, NeonCard, Row, SavedField, SavedNumberField, eb, type CpMobileApi } from './ui';

type Weapon = CyberpunkSheet['weapons'][number];
type Item = CyberpunkSheet['inventory'][number];
const qualityOptions = CP_QUALITIES.map((item) => ({ value: item, label: cpQualityLabels[item] }));
const magazineNames = ['padrão', 'estendido', 'tambor'];

export function GearTab({ api }: { api: CpMobileApi }) {
  const { sheet, canPlay, busy } = api;
  const confirm = useConfirm();
  const [text, setText] = useState('');
  const [quality, setQuality] = useState<CpQuality>('padrao');
  const [shopOpen, setShopOpen] = useState(false);
  /** Último cromo visível instalado: oferece o prompt para pôr na foto. */
  const [installed, setInstalled] = useState<CpCyberware | null>(null);
  const cash = Math.min(1_000_000, Math.max(0, Math.trunc(Number(text) || 0)));
  const locked = !canPlay || busy;
  const setWeapon = (index: number, values: Partial<Weapon>) =>
    void api.update((current) => ({
      ...current,
      weapons: current.weapons.map((item, position) =>
        position === index ? { ...item, ...values } : item,
      ),
    }));
  const setItem = (index: number, values: Partial<Item>) =>
    void api.update((current) => ({
      ...current,
      inventory: current.inventory.map((item, position) =>
        position === index ? { ...item, ...values } : item,
      ),
    }));
  const setArmor = (location: 'body' | 'head', value: CyberpunkSheet['armor']['body']) =>
    void api.update((current) => ({
      ...current,
      armor: { ...current.armor, [location]: value },
    }));
  const pay = (sign: 1 | -1) => {
    setText('');
    void api.update((current) => ({ ...current, money: current.money + sign * cash }));
  };

  return (
    <>
      <NeonCard title={eb(sheet.money)} description="Eurodólares (eb), o dinheiro do personagem.">
        <Field
          label="Valor"
          keyboardType="number-pad"
          maxLength={7}
          value={text}
          editable={canPlay}
          onChangeText={setText}
        />
        <Row>
          <Button
            compact
            variant="secondary"
            label="Receber"
            disabled={locked || !cash}
            onPress={() => pay(1)}
          />
          <Button
            compact
            variant="ghost"
            label="Gastar"
            disabled={locked || !cash}
            onPress={() => pay(-1)}
          />
        </Row>
      </NeonCard>

      <NeonCard
        title="Armas"
        description="Excelente soma 1 no ataque; Má qualidade trava na falha crítica."
      >
        {sheet.weapons.length === 0 ? (
          <AppText variant="muted">Nenhuma arma carregada.</AppText>
        ) : null}
        {sheet.weapons.map((weapon, index) => (
          <Box key={index}>
            <AppText style={{ fontFamily: fonts.sansSemiBold }}>{weapon.name}</AppText>
            <AppText variant="small">
              {weapon.damage} · {findCpSkill(weapon.skill)?.label} · CDT {weapon.rof} (ataques por
              Ação)
              {weapon.ammo ? ` · ${weapon.ammo}` : ''} · {cpQualityLabels[weapon.quality]}
            </AppText>
            {canPlay ? (
              <PickerField
                label="Qualidade"
                value={weapon.quality}
                options={qualityOptions}
                onChange={(value) => setWeapon(index, { quality: value as CpQuality })}
              />
            ) : null}
            {canPlay && weapon.magazines.length > 1 ? (
              <PickerField
                label="Carregador"
                value={String(weapon.magazine)}
                options={[...new Set(weapon.magazines)].map((size, position) => ({
                  value: String(size),
                  label: `${size} (${magazineNames[position] ?? 'outro'})`,
                }))}
                onChange={(value) => {
                  const magazine = Number(value);
                  setWeapon(index, { magazine, loaded: Math.min(weapon.loaded, magazine) });
                }}
              />
            ) : null}
            {weapon.magazine ? (
              <SavedNumberField
                label={`Balas no carregador (de ${weapon.magazine})`}
                value={weapon.loaded}
                max={weapon.magazine}
                disabled={locked}
                onSave={(loaded) => setWeapon(index, { loaded })}
              />
            ) : null}
            <SavedField
              label="Acessórios e notas"
              value={weapon.notes}
              max={1000}
              disabled={locked}
              onSave={(notes) => setWeapon(index, { notes })}
            />
            <Button
              compact
              variant="ghost"
              label="Remover"
              accessibilityLabel={`Remover ${weapon.name}`}
              disabled={locked}
              onPress={() =>
                void api.update((current) => ({
                  ...current,
                  weapons: current.weapons.filter((_, position) => position !== index),
                }))
              }
            />
          </Box>
        ))}
      </NeonCard>

      <NeonCard
        title="Armadura"
        description="SP é a proteção: o dano acima dela passa, e cada acerto que fura a armadura tira 1 ponto da SP (ablação). Corpo e cabeça são peças separadas; vale a maior SP de cada local. Blindagem implantada fica na aba Cromo."
      >
        {(['body', 'head'] as const).map((location) => {
          const piece = sheet.armor[location];
          return (
            <Box key={location}>
              <AppText>
                {location === 'body' ? 'Corpo' : 'Cabeça'}: {piece?.name ?? 'nada'}
              </AppText>
              {piece ? (
                <>
                  <SavedNumberField
                    label={`SP (máximo ${piece.maxSp})`}
                    value={piece.sp}
                    max={piece.maxSp}
                    disabled={locked}
                    onSave={(sp) => setArmor(location, { ...piece, sp })}
                  />
                  <Button
                    compact
                    variant="ghost"
                    label="Descartar"
                    accessibilityLabel={`Descartar ${piece.name}`}
                    disabled={locked}
                    onPress={() => setArmor(location, null)}
                  />
                </>
              ) : null}
            </Box>
          );
        })}
        {sheet.armor.shield ? (
          <Button
            compact
            variant="ghost"
            label={`Descartar ${sheet.armor.shield.name}`}
            disabled={locked}
            onPress={() =>
              void api.update((current) => ({
                ...current,
                armor: { ...current.armor, shield: null },
              }))
            }
          />
        ) : null}
      </NeonCard>

      <NeonCard title="Inventário">
        <Button
          compact
          variant="secondary"
          label="Item à mão"
          disabled={locked || sheet.inventory.length >= 200}
          onPress={() =>
            void api.update((current) => ({
              ...current,
              inventory: [
                ...current.inventory,
                { name: 'Novo item', key: '', type: 'gear', quantity: 1, cost: 0, notes: '' },
              ],
            }))
          }
        />
        {CP_GEAR_TYPES.map((type) => {
          const items = sheet.inventory
            .map((item, index) => ({ item, index }))
            .filter(({ item }) => item.type === type);
          if (!items.length) return null;
          return (
            <View key={type} style={{ gap: spacing[2] }}>
              <AppText variant="eyebrow">{cpGearTypeLabels[type]}</AppText>
              {items.map(({ item, index }) => (
                <Box key={index}>
                  <SavedField
                    label="Nome"
                    value={item.name}
                    max={160}
                    disabled={locked}
                    onSave={(name) => {
                      if (name.trim()) setItem(index, { name: name.trim() });
                    }}
                  />
                  <SavedNumberField
                    label="Quantidade"
                    value={item.quantity}
                    max={100000}
                    disabled={locked}
                    onSave={(quantity) => setItem(index, { quantity })}
                  />
                  <SavedField
                    label="Notas"
                    value={item.notes}
                    max={1000}
                    disabled={locked}
                    onSave={(notes) => setItem(index, { notes })}
                  />
                  <Button
                    compact
                    variant="ghost"
                    label="Remover"
                    accessibilityLabel={`Remover ${item.name}`}
                    disabled={locked}
                    onPress={() =>
                      void api.update((current) => ({
                        ...current,
                        inventory: current.inventory.filter((_, position) => position !== index),
                      }))
                    }
                  />
                </Box>
              ))}
            </View>
          );
        })}
      </NeonCard>

      {api.book.gear.length ? (
        <NeonCard
          title="Mercado noturno"
          description={
            api.showHumanity
              ? 'Compra descontando do dinheiro. Cyberware rola a perda de Humanidade (em segredo, só você vê) e já fica instalado.'
              : 'Compra descontando do dinheiro (eb = eurodólares). Implantes já ficam instalados; o preço na mente você sente, não vê.'
          }
        >
          <Button
            compact
            variant={shopOpen ? 'ghost' : 'secondary'}
            label={shopOpen ? 'Fechar o mercado' : 'Abrir o mercado'}
            onPress={() => setShopOpen((open) => !open)}
          />
          {shopOpen ? (
            <>
              <PickerField
                label="Qualidade das armas compradas"
                value={quality}
                options={qualityOptions}
                onChange={(value) => setQuality(value as CpQuality)}
              />
              <CyberpunkCatalog
                book={api.book}
                addLabel="Comprar"
                disabled={locked}
                showHumanity={api.showHumanity}
                limit={sheet.money}
                sheet={sheet}
                gm={api.showHumanity}
                onAdd={(line, item, check) =>
                  void api.run(async () => {
                    const copy = chromeConfirmCopy(item.name, check);
                    if (
                      line.kind === 'cp_cyberware' &&
                      !(await confirm({
                        title: copy.title,
                        message: [
                          copy.warning,
                          ...(check?.lines ?? []).map((text) => `• ${text}`),
                          api.showHumanity ? '' : CP_CHROME_WARNING,
                        ]
                          .filter(Boolean)
                          .join('\n'),
                        confirmLabel: copy.confirmLabel,
                      }))
                    )
                      return;
                    const cost = purchaseCost(api.book, line, quality);
                    if (cost > sheet.money) {
                      api.notify(
                        'warning',
                        'Dinheiro insuficiente',
                        `${item.name} custa ${eb(cost)}.`,
                      );
                      return;
                    }
                    const bought = await buyItem(
                      line.kind === 'cp_cyberware' ? api.hiddenRoll : api.roll,
                      sheet,
                      api.book,
                      line,
                      quality,
                    );
                    if (!bought || !(await api.update(() => bought.sheet))) return;
                    const before = new Set(sheet.cyberware.map((piece) => piece.id));
                    const fresh = bought.sheet.cyberware.find(
                      (piece) => !before.has(piece.id) && chromeLook(piece),
                    );
                    if (fresh) setInstalled(withPieceSide(bought.sheet, fresh));
                    api.notify(
                      'success',
                      `${item.name}: −${eb(bought.cost)}`,
                      !bought.humanity
                        ? undefined
                        : api.showHumanity
                          ? `Humanidade −${bought.humanity}.`
                          : humanitySign(bought.sheet).text,
                    );
                  })
                }
              />
              {installed ? (
                <ChromePromptCard piece={installed} mode="add" onClose={() => setInstalled(null)} />
              ) : null}
            </>
          ) : null}
        </NeonCard>
      ) : null}
    </>
  );
}
