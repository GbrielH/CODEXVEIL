import { characterPortraitPath, setCharacterPortrait } from '@codexveil/database';
import {
  SDS_CRIMES,
  SDS_DEFAULT_TARGET,
  SDS_DEFENSE_MODS,
  SDS_DRUNK,
  SDS_DRUNK_STATE,
  SDS_MANEUVERS,
  SDS_MAX_SCORE,
  SDS_SURRENDER,
  SDS_WEAPONS,
  SDS_WEAPON_MODS,
  bountyFor,
  reputationLabel,
  sdsAbilityByKey,
  sdsWeaponByKey,
  sessionUses,
  somDasSeisSystem,
  type SdsSheet,
  type SdsWeaponEntry,
} from '@codexveil/rpg-systems/som-das-seis';
import Storage from '@/lib/storage';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { TokenImageCard } from '@/components/characters/token-image-card';
import { Button } from '@/components/ui/button';
import { CheckRow, Chip, ChipRow } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { ImageUploadButtons } from '@/components/ui/image-upload';
import { AppText, Card } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { useUnsavedWork } from '@/lib/campaign-nav';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

const row = { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 } as const;

interface Part {
  sheet: SdsSheet;
  save: (next: SdsSheet) => Promise<boolean>;
  canEditPlay: boolean;
  canEditSheet: boolean;
}

/** Rola no mural da campanha (ou no aparelho, sem campanha). `null` = não rolou. */
export type RollDice = (label: string, count?: number) => Promise<number[] | null>;

// -------------------------------------------------------------------------- Ajustes do teste

interface TestSettings {
  target: number;
  situation: number;
}

const settingsKey = (characterId: string) => `codexveil:sds-ajustes:${characterId}`;

function readSettings(characterId: string): TestSettings {
  try {
    const saved = JSON.parse(
      Storage.getItemSync(settingsKey(characterId)) ?? '{}',
    ) as Partial<TestSettings>;
    return {
      target: Number(saved.target) || SDS_DEFAULT_TARGET,
      situation: Number(saved.situation) || 0,
    };
  } catch {
    return { target: SDS_DEFAULT_TARGET, situation: 0 };
  }
}

/** Alvo e bônus da situação, lembrados por personagem neste aparelho (igual ao site). */
export function useTestSettings(characterId: string) {
  const [settings, setState] = useState(() => readSettings(characterId));
  const save = (next: TestSettings) => {
    setState(next);
    void Storage.setItem(settingsKey(characterId), JSON.stringify(next)).catch(() => undefined);
  };
  return [settings, save] as const;
}

/** Bolinhas de 0 a 5. Tocar na última cheia tira um ponto, como no site. */
export function Pips({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange?: (value: number) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: 4 }} accessibilityLabel={`${label}: ${value}`}>
      {Array.from({ length: SDS_MAX_SCORE }, (_, index) => {
        const filled = index < value;
        return (
          <Pressable
            key={index}
            disabled={!onChange}
            onPress={() => onChange?.(filled && index === value - 1 ? index : index + 1)}
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${index + 1}`}
            accessibilityState={{ selected: filled, disabled: !onChange }}
            hitSlop={{ top: 10, bottom: 10, left: 2, right: 2 }}
            style={{
              width: 24,
              height: 24,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: filled ? '#e9a35a' : colors.lineStrong,
              backgroundColor: filled ? '#a34e1f' : colors.sunken,
            }}
          />
        );
      })}
    </View>
  );
}

// -------------------------------------------------------------------- Defesa, estado e armas

export function DefenseCard({
  sheet,
  save,
  canEditPlay,
  canEditSheet,
  rollDice,
}: Part & { rollDice: RollDice }) {
  const toast = useToast();
  return (
    <Card>
      <AppText variant="heading">Defesa e estado</AppText>
      <AppText variant="small">
        Item de defesa improvisado (soma na Defesa e cobra um preço)
      </AppText>
      <ChipRow>
        <Chip
          label="Nenhum"
          selected={sheet.defenseItem === 0}
          disabled={!canEditSheet}
          onPress={() => void save({ ...sheet, defenseItem: 0 })}
        />
        {SDS_DEFENSE_MODS.map((mod) => (
          <Chip
            key={mod.bonus}
            label={`+${mod.bonus} ($${mod.cost}): ${mod.penalty}`}
            selected={sheet.defenseItem === mod.bonus}
            disabled={!canEditSheet}
            onPress={() => void save({ ...sheet, defenseItem: mod.bonus })}
          />
        ))}
      </ChipRow>
      <CheckRow
        label={SDS_DRUNK_STATE.label}
        description={`${SDS_DRUNK_STATE.effect}. ${SDS_DRUNK_STATE.note}`}
        checked={sheet.drunk}
        disabled={!canEditPlay}
        onChange={(drunk) => void save({ ...sheet, drunk })}
      />
      <View style={row}>
        <Button
          label="Nível de Porre (2d6)"
          compact
          variant="secondary"
          disabled={!canEditPlay}
          onPress={async () => {
            const values = await rollDice('Nível de Porre', 2);
            if (!values) return;
            const total = values[0]! + values[1]!;
            toast({
              tone: 'info',
              title: `Nível de Porre ${total}`,
              description: SDS_DRUNK[total - 2],
            });
          }}
        />
        <Button
          label="Mãos ao Alto (render-se, 1d6)"
          compact
          variant="secondary"
          disabled={!canEditPlay}
          onPress={async () => {
            const value = (await rollDice('Mãos ao Alto'))?.[0];
            if (value === undefined) return;
            toast({
              tone: 'info',
              title: `Mãos ao Alto: ${value}`,
              description: SDS_SURRENDER[value - 1],
            });
          }}
        />
      </View>
    </Card>
  );
}

/** Comprar, modificar, consertar e tirar armas (quem edita a ficha), como no site. */
export function WeaponsCard({ sheet, save, canEditSheet }: Part) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(SDS_WEAPONS[0]!.key);
  if (!canEditSheet) return null;
  const chosen = sdsWeaponByKey.get(key)!;
  const update = (next: SdsWeaponEntry) =>
    void save({
      ...sheet,
      weapons: sheet.weapons.map((entry) => (entry.id === next.id ? next : entry)),
    });
  const add = (pay: boolean) =>
    void save({
      ...sheet,
      moneyCents: sheet.moneyCents - (pay ? chosen.price * 100 : 0),
      weapons: [
        ...sheet.weapons,
        {
          id: `${chosen.key}-${Date.now().toString(36)}`,
          key: chosen.key,
          name: chosen.name,
          damage: chosen.damage,
          ammo: chosen.ammo,
          loaded: chosen.ammo ?? 0,
          mods: [],
          broken: false,
          notes: chosen.notes ?? '',
        },
      ],
    });
  return (
    <Card>
      <Button
        label={open ? 'Fechar as armas' : 'Comprar, modificar ou consertar armas'}
        variant="secondary"
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <>
          {sheet.weapons.map((weapon) => (
            <View key={weapon.id} style={{ gap: 6 }}>
              <AppText variant="heading">
                {weapon.name}
                {weapon.broken ? ' (quebrada)' : ''}
              </AppText>
              <ChipRow>
                {SDS_WEAPON_MODS.map((mod) => {
                  const on = weapon.mods.includes(mod.key);
                  return (
                    <Chip
                      key={mod.key}
                      role="checkbox"
                      label={`${mod.name} ($${mod.cost})`}
                      selected={on}
                      onPress={() =>
                        update({
                          ...weapon,
                          mods: on
                            ? weapon.mods.filter((item) => item !== mod.key)
                            : [...weapon.mods, mod.key],
                        })
                      }
                    />
                  );
                })}
              </ChipRow>
              <View style={row}>
                {weapon.broken ? (
                  <Button
                    label="Consertada ($500)"
                    compact
                    variant="secondary"
                    onPress={() => update({ ...weapon, broken: false })}
                  />
                ) : null}
                <Button
                  label="Tirar da ficha"
                  compact
                  variant="ghost"
                  onPress={() =>
                    void save({
                      ...sheet,
                      weapons: sheet.weapons.filter((entry) => entry.id !== weapon.id),
                    })
                  }
                />
              </View>
            </View>
          ))}
          <AppText variant="heading">Nova arma</AppText>
          <ChipRow>
            {SDS_WEAPONS.map((weapon) => (
              <Chip
                key={weapon.key}
                label={`${weapon.name} ($${weapon.price})`}
                selected={key === weapon.key}
                onPress={() => setKey(weapon.key)}
              />
            ))}
          </ChipRow>
          <View style={row}>
            <Button label="Comprar" compact variant="secondary" onPress={() => add(true)} />
            <Button label="Pegar sem pagar" compact variant="ghost" onPress={() => add(false)} />
          </View>
        </>
      ) : null}
    </Card>
  );
}

// ------------------------------------------------------------------- Habilidades e Tormento

export function AbilitiesTab({ sheet, save, canEditPlay, canEditSheet }: Part) {
  return (
    <>
      <Card>
        <AppText variant="heading">Habilidades</AppText>
        <AppText variant="small">
          Os usos por sessão voltam no fim da sessão (aba Cartas de Sina).
        </AppText>
        {sheet.abilities.length === 0 ? <AppText variant="muted">Nenhuma.</AppText> : null}
        {sheet.abilities.map((entry, index) => {
          const ability = sdsAbilityByKey.get(entry.key);
          const maneuver = SDS_MANEUVERS.find((item) => item.key === entry.maneuver);
          const limit = sessionUses(entry.key, sheet.level);
          const used = sheet.uses[entry.key] ?? 0;
          return (
            <View key={`${entry.key}-${index}`} style={{ gap: 4, marginTop: spacing[2] }}>
              <AppText style={{ color: colors.fgAccent }}>♪ {ability?.name ?? entry.key}</AppText>
              {ability ? <AppText>{ability.text}</AppText> : null}
              {maneuver ? (
                <AppText>
                  Manobra: {maneuver.name}. {maneuver.text}
                </AppText>
              ) : null}
              <View style={row}>
                {limit !== null ? (
                  <>
                    <AppText variant="small">
                      Usos nesta sessão: {used}/{limit}
                    </AppText>
                    <Button
                      label="Usar"
                      compact
                      variant="secondary"
                      disabled={!canEditPlay || used >= limit}
                      onPress={() =>
                        void save({ ...sheet, uses: { ...sheet.uses, [entry.key]: used + 1 } })
                      }
                    />
                  </>
                ) : null}
                {canEditSheet ? (
                  <Button
                    label="Remover"
                    compact
                    variant="ghost"
                    onPress={() =>
                      void save({
                        ...sheet,
                        abilities: sheet.abilities.filter((_, position) => position !== index),
                      })
                    }
                  />
                ) : null}
              </View>
            </View>
          );
        })}
      </Card>
      <Card>
        <AppText variant="heading">Tormento</AppText>
        <AppText variant="small">
          A mácula que nunca deixa a personagem em paz. Quando ela atrapalha uma cena, a Juíza pode
          dar uma Carta de Sina.
        </AppText>
        <AppText style={{ color: colors.fgAccent }}>
          {sheet.torment.text || 'Sem Tormento definido.'}
        </AppText>
        <CheckRow
          label="Tormento resolvido (a Juíza pode dar um novo)"
          checked={sheet.torment.redeemed}
          disabled={!canEditPlay}
          onChange={(redeemed) => void save({ ...sheet, torment: { ...sheet.torment, redeemed } })}
        />
      </Card>
    </>
  );
}

// ----------------------------------------------------------------- Reputação e recompensa

const crimesBounty = (list: readonly string[]) =>
  bountyFor(
    list.map((name) => ({ bounty: SDS_CRIMES.find((entry) => entry.crime === name)?.bounty ?? 0 })),
  );

export function ReputationCard({ sheet, save, canEditPlay, canEditSheet }: Part) {
  const [name, setName] = useState(sheet.reputation.name);
  const [adding, setAdding] = useState(false);
  const setCrimes = (crimes: string[]) =>
    void save({ ...sheet, crimes, bounty: crimesBounty(crimes) });
  return (
    <Card>
      <AppText variant="heading">Reputação</AppText>
      <AppText variant="small">{reputationLabel(sheet.reputation.value)}</AppText>
      <ChipRow>
        {([-1, 0, 1] as const).map((value) => (
          <Chip
            key={value}
            label={value < 0 ? 'Má' : value > 0 ? 'Boa' : 'Nenhuma'}
            selected={sheet.reputation.value === value}
            disabled={!canEditPlay}
            onPress={() => void save({ ...sheet, reputation: { ...sheet.reputation, value } })}
          />
        ))}
      </ChipRow>
      <AppText variant="small">
        A Juíza move a barra conforme as atitudes: +1 onde a reputação ajuda, −1 onde atrapalha.
      </AppText>
      <Field
        label="Nome que a fama deu (ex.: “A Viúva de Tucson”)"
        value={name}
        maxLength={80}
        editable={canEditPlay}
        onChangeText={setName}
        onBlur={() => {
          if (name.trim() !== sheet.reputation.name)
            void save({ ...sheet, reputation: { ...sheet.reputation, name: name.trim() } });
        }}
      />
      <AppText variant="heading">Recompensa: ${sheet.bounty}</AppText>
      {sheet.crimes.map((crime, index) => (
        <View key={`${crime}-${index}`} style={row}>
          <AppText style={{ flex: 1 }}>
            {crime} (${SDS_CRIMES.find((entry) => entry.crime === crime)?.bounty ?? 0})
          </AppText>
          {canEditSheet ? (
            <Button
              label="Retirar"
              compact
              variant="ghost"
              onPress={() => setCrimes(sheet.crimes.filter((_, position) => position !== index))}
            />
          ) : null}
        </View>
      ))}
      {canEditPlay ? (
        <Button
          label={adding ? 'Fechar a lista de crimes' : 'Registrar crime'}
          compact
          variant="secondary"
          onPress={() => setAdding(!adding)}
        />
      ) : null}
      {adding ? (
        <ChipRow>
          {SDS_CRIMES.map((entry) => (
            <Chip
              key={entry.crime}
              role="button"
              label={`${entry.crime} ($${entry.bounty})`}
              selected={false}
              onPress={() => {
                setCrimes([...sheet.crimes, entry.crime]);
                setAdding(false);
              }}
            />
          ))}
        </ChipRow>
      ) : null}
      {sheet.dishonor.length ? (
        <AppText variant="small">
          Honra ferida: −1 em todos os testes contra {sheet.dishonor.join(', ')}.
        </AppText>
      ) : null}
    </Card>
  );
}

// ------------------------------------------------------------------------------- Personagem

export function CharacterTab({
  sheet,
  save,
  canEditSheet,
  characterId,
  characterName,
  portraitPath,
  portraitUrl,
  version,
  onVersion,
  onReload,
}: Part & {
  characterId: string;
  characterName: string;
  portraitPath: string | null;
  portraitUrl: string | null;
  version: number;
  onVersion: (version: number) => void;
  onReload?: () => void;
}) {
  const toast = useToast();
  const [draft, setDraft] = useState({
    appearance: sheet.appearance,
    history: sheet.history,
    notes: sheet.notes,
  });
  const dirty =
    draft.appearance !== sheet.appearance ||
    draft.history !== sheet.history ||
    draft.notes !== sheet.notes;
  const [savingTexts, setSavingTexts] = useState(false);
  useUnsavedWork(canEditSheet && (dirty || savingTexts));
  return (
    <>
      <Card>
        <AppText variant="heading">Retrato</AppText>
        {portraitUrl ? (
          <Image
            source={{ uri: portraitUrl }}
            accessibilityLabel={`Foto de ${characterName}`}
            style={{ width: '100%', aspectRatio: 1, borderRadius: 8 }}
            resizeMode="cover"
          />
        ) : (
          <AppText variant="muted">Sem foto ainda.</AppText>
        )}
        {canEditSheet ? (
          <ImageUploadButtons
            preset="portrait"
            label="Enviar foto"
            currentPath={portraitPath}
            pathFor={(fileName) => characterPortraitPath(characterId, fileName)}
            apply={async (path) =>
              onVersion(await setCharacterPortrait(getSupabase(), characterId, path, version))
            }
            onDone={() => {
              toast({ tone: 'success', title: 'Foto atualizada.' });
              onReload?.();
            }}
          />
        ) : null}
      </Card>
      {canEditSheet ? <TokenImageCard characterId={characterId} /> : null}
      <Card>
        <AppText variant="heading">Quem ela é</AppText>
        {(
          [
            ['appearance', 'Aparência'],
            ['history', 'História'],
            ['notes', 'Notas'],
          ] as const
        ).map(([field, label]) => (
          <Field
            key={field}
            label={label}
            multiline
            editable={canEditSheet}
            value={draft[field]}
            onChangeText={(value) => setDraft({ ...draft, [field]: value })}
          />
        ))}
        {canEditSheet ? (
          <Button
            label="Salvar textos"
            compact
            disabled={!dirty || savingTexts}
            onPress={() => {
              setSavingTexts(true);
              void save({ ...sheet, ...draft })
                .then((saved) => {
                  if (saved) toast({ tone: 'success', title: 'Textos salvos' });
                })
                .finally(() => setSavingTexts(false));
            }}
          />
        ) : null}
      </Card>
      <AppText variant="small">{somDasSeisSystem.license.attribution}</AppText>
    </>
  );
}
