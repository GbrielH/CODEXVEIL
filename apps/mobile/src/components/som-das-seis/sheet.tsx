import { saveCharacterSheet } from '@codexveil/database';
import {
  SDS_ABILITIES,
  SDS_ATTRIBUTES,
  SDS_BACKGROUNDS,
  SDS_DEFAULT_TARGET,
  attackBonus,
  cardLabel,
  damageTotal,
  defaultRandom,
  parseDamage,
  resolveAttack,
  resolveAttributeTest,
  resolveTest,
  sdsAttributeLabels,
  sdsBackgroundLabels,
  sdsDerived,
  weaponDamage,
  type SdsAttribute,
  type SdsBackground,
  type SdsSheet,
  type SdsWeaponEntry,
} from '@codexveil/rpg-systems/som-das-seis';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/controls';
import { AppText, Card } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

const abilityName = new Map(SDS_ABILITIES.map((ability) => [ability.key, ability]));

function money(cents: number) {
  return `$${(cents / 100).toFixed(2).replace('.', ',')}`;
}

type Last = { title: string; detail: string; success: boolean | null };

/**
 * Ficha de O Som das Seis no app (só jogar): PV, testes de Antecedente e de Atributo contra o alvo
 * (7 por padrão), ataque e dano das armas, Cartas de Sina guardadas e o resto da ficha para ler.
 * Edição completa, compras, montaria e o duelo de poker ficam no site.
 */
export function SomDasSeisMobileSheet({
  character,
  sheet: initial,
  canEditPlay,
}: {
  character: { id: string; name: string; version: number };
  sheet: SdsSheet;
  canEditPlay: boolean;
}) {
  const toast = useToast();
  const [sheet, setSheet] = useState(initial);
  const [version, setVersion] = useState(character.version);
  const [target, setTarget] = useState(SDS_DEFAULT_TARGET);
  const [forced, setForced] = useState(false);
  const [defense, setDefense] = useState(5);
  const [last, setLast] = useState<Last | null>(null);
  const derived = sdsDerived(sheet);

  const save = async (next: SdsSheet) => {
    const previous = sheet;
    setSheet(next);
    try {
      const saved = await saveCharacterSheet(getSupabase(), character.id, version, { sheet: next });
      setVersion(saved.version);
    } catch (error) {
      setSheet(previous);
      toast({ tone: 'danger', title: 'A ficha não foi salva', description: failureMessage(error) });
    }
  };

  const testBackground = (key: SdsBackground) => {
    const result = resolveTest({
      roll: defaultRandom(6),
      bonus: sheet.backgrounds[key] - (sheet.drunk ? 1 : 0),
      target,
      forced,
    });
    setLast({
      title: `${sdsBackgroundLabels[key]}${result.forced ? ' (forçado)' : ''}`,
      detail: `1d6 ${result.roll} + ${result.bonus} = ${result.total} contra ${result.target}`,
      success: result.success,
    });
    setForced(false);
  };
  const testAttribute = (key: SdsAttribute) => {
    const result = resolveAttributeTest(defaultRandom(6), sheet.attributes[key]);
    setLast({
      title: sdsAttributeLabels[key],
      detail: `1d6 ${result.roll} + ${result.bonus} = ${result.total} contra ${result.target}`,
      success: result.success,
    });
  };
  const attack = (weapon: SdsWeaponEntry | null) => {
    const result = resolveAttack({
      roll: defaultRandom(6),
      attackBonus: attackBonus(sheet, weapon),
      targetDefense: defense,
    });
    let detail = `1d6 ${result.roll} + ${result.bonus} = ${result.total} contra Defesa ${result.defense}`;
    if (result.naturalOne) detail += ' · 1 no dado: falha (confirme a falha crítica)';
    if (result.hit) {
      const formula = weaponDamage(sheet, weapon);
      const parsed = parseDamage(formula);
      if (parsed) {
        const values = Array.from({ length: parsed.count }, () => defaultRandom(6));
        detail += ` · dano ${formula} = ${damageTotal(parsed, values)}`;
      }
      if (result.criticalCandidate) detail += ' · 6 no dado: confirme o crítico';
    }
    setLast({ title: `Ataque · ${weapon?.name ?? 'Desarmado'}`, detail, success: result.hit });
  };

  const row = { flexDirection: 'row', alignItems: 'center', gap: 8 } as const;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={{ padding: spacing[4], gap: spacing[4] }}
    >
      <Card ornate>
        <AppText variant="title">{character.name}</AppText>
        <AppText variant="muted">
          Nível {sheet.level} · XP {sheet.xp} · {money(sheet.moneyCents)}
          {sheet.bounty ? ` · Recompensa $${sheet.bounty}` : ''}
        </AppText>
        <AppText>
          Ações {derived.actions} · Iniciativa {derived.initiative} · Defesa {derived.defense}
        </AppText>
        {sheet.torment.text ? (
          <AppText variant="small">Tormento: {sheet.torment.text}</AppText>
        ) : null}
      </Card>

      <Card>
        <AppText variant="heading">
          Pontos de Vida · {sheet.hp}/{derived.hpMax}
        </AppText>
        <View style={row}>
          <Button
            label="−1"
            variant="secondary"
            compact
            disabled={!canEditPlay}
            onPress={() => void save({ ...sheet, hp: Math.max(-99, sheet.hp - 1) })}
          />
          <Button
            label="+1"
            variant="secondary"
            compact
            disabled={!canEditPlay || sheet.hp >= derived.hpMax}
            onPress={() => void save({ ...sheet, hp: Math.min(derived.hpMax, sheet.hp + 1) })}
          />
          <Chip
            role="checkbox"
            label="Bêbado"
            selected={sheet.drunk}
            disabled={!canEditPlay}
            onPress={() => void save({ ...sheet, drunk: !sheet.drunk })}
          />
        </View>
        {sheet.hp <= 0 ? (
          <AppText style={{ color: colors.danger }}>
            Caída: no início do turno, faça a rolagem contra a morte (na ficha do site ou com a
            Juíza).
          </AppText>
        ) : null}
      </Card>

      <Card>
        <AppText variant="heading">Testes · alvo {target}</AppText>
        <View style={row}>
          <Button
            label="−"
            compact
            variant="ghost"
            onPress={() => setTarget(Math.max(2, target - 1))}
          />
          <AppText variant="number">{target}</AppText>
          <Button
            label="+"
            compact
            variant="ghost"
            onPress={() => setTarget(Math.min(12, target + 1))}
          />
          <Chip
            role="checkbox"
            label="Forçar a rolagem (−1 no alvo)"
            selected={forced}
            onPress={() => setForced(!forced)}
          />
        </View>
        <AppText variant="small">Antecedentes (a Juíza define o alvo; 7 por padrão)</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {SDS_BACKGROUNDS.map((key) => (
            <Button
              key={key}
              compact
              variant="secondary"
              label={`${sdsBackgroundLabels[key]} +${sheet.backgrounds[key]}`}
              disabled={!canEditPlay}
              onPress={() => testBackground(key)}
            />
          ))}
        </View>
        <AppText variant="small">Atributos (sempre contra 7, sem forçar)</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {SDS_ATTRIBUTES.map((key) => (
            <Button
              key={key}
              compact
              variant="secondary"
              label={`${sdsAttributeLabels[key]} +${sheet.attributes[key]}`}
              disabled={!canEditPlay}
              onPress={() => testAttribute(key)}
            />
          ))}
        </View>
      </Card>

      <Card>
        <AppText variant="heading">Ataques · Defesa do alvo {defense}</AppText>
        <View style={row}>
          <Button
            label="−"
            compact
            variant="ghost"
            onPress={() => setDefense(Math.max(1, defense - 1))}
          />
          <AppText variant="number">{defense}</AppText>
          <Button
            label="+"
            compact
            variant="ghost"
            onPress={() => setDefense(Math.min(15, defense + 1))}
          />
        </View>
        {sheet.weapons.map((weapon) => (
          <Button
            key={weapon.id}
            variant="secondary"
            label={`${weapon.name} · ${weaponDamage(sheet, weapon)}${weapon.broken ? ' (quebrada)' : ''}`}
            disabled={!canEditPlay || weapon.broken}
            onPress={() => attack(weapon)}
          />
        ))}
        <Button
          variant="ghost"
          label={`Desarmado · ${weaponDamage(sheet, null)}`}
          disabled={!canEditPlay}
          onPress={() => attack(null)}
        />
        <AppText variant="small">
          Munição, recarga e quebra de armas ficam na ficha do site.
        </AppText>
      </Card>

      {last ? (
        <Card>
          <AppText variant="heading">{last.title}</AppText>
          {last.success !== null ? (
            <AppText style={{ color: last.success ? colors.success : colors.danger }}>
              {last.success ? 'Sucesso' : 'Falha'}
            </AppText>
          ) : null}
          <AppText variant="muted">{last.detail}</AppText>
        </Card>
      ) : null}

      <Card>
        <AppText variant="heading">Habilidades</AppText>
        {sheet.abilities.length === 0 ? <AppText variant="muted">Nenhuma.</AppText> : null}
        {sheet.abilities.map((entry, index) => {
          const ability = abilityName.get(entry.key);
          return (
            <View key={`${entry.key}-${index}`} style={{ gap: 2 }}>
              <AppText>
                {ability?.name ?? entry.key}
                {entry.maneuver ? ` · ${entry.maneuver}` : ''}
                {ability?.limit ? ` (${ability.limit})` : ''}
              </AppText>
              {ability ? <AppText variant="small">{ability.summary}</AppText> : null}
            </View>
          );
        })}
      </Card>

      <Card>
        <AppText variant="heading">Cartas de Sina</AppText>
        <AppText>
          {sheet.fate.cards.length
            ? sheet.fate.cards.map(cardLabel).join(' · ')
            : 'Nenhuma guardada.'}
        </AppText>
        <AppText variant="small">Puxar e usar cartas é pelo site, junto da Juíza.</AppText>
      </Card>

      <Card>
        <AppText variant="heading">Equipamento</AppText>
        {sheet.equipment.length === 0 ? <AppText variant="muted">Nada anotado.</AppText> : null}
        {sheet.equipment.map((item, index) => (
          <AppText key={`${item.name}-${index}`}>
            {item.quantity > 1 ? `${item.quantity}× ` : ''}
            {item.name}
          </AppText>
        ))}
        {sheet.mount.has ? (
          <AppText>
            Montaria: {sheet.mount.name || sheet.mount.kind || 'sem nome'} · vida {sheet.mount.life}
          </AppText>
        ) : null}
      </Card>
    </ScrollView>
  );
}
