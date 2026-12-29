import {
  getCharacterSheetState,
  saveCharacterSheet,
  type PartyCharacter,
} from '@codexveil/database';
import {
  CP_HUMANITY_GM_HELP,
  CYBERPUNK_RESOURCE_KEYS,
  computeCyberpunkDerived,
  cyberpunkSheetSchema,
  gmSetHumanity,
  humanityAccount,
  humanityBand,
  humanityBandsForGm,
  humanitySign,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useRouter } from 'expo-router';
import { ChevronDown, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { useUnsavedDraft, useUnsavedWork } from '@/lib/campaign-nav';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { HumanityAccountView } from '@/components/cyberpunk-red/humanity-card';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { AppText, Badge, Card, CardTitle } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, radii, spacing } from '@/lib/theme';
import { Fold } from './combat';
import { useGmTable } from './gm-table';
import { NumberInput } from './number-input';
import { parseWhole } from './roster';

const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Teto do campo da máxima: folga acima do maior valor possível pelo livro. */
const MAX_HUMANITY = 200;

interface Entry {
  character: PartyCharacter;
  npc: boolean;
  /** Do grupo, no combate aberto ou separado para a sessão: aparece primeiro. */
  now: boolean;
}

/**
 * Humanidade de cada personagem e NPC de ficha completa (Cyberpunk RED), com o ajuste do mestre. Só
 * existe na tela do mestre: o jogador lê apenas a frase, e o banco não manda os números para ele.
 */
export function Humanity() {
  const { party, npcSheets, encounter, featured } = useGmTable();
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const fighting = new Set(encounter?.combatants.map((entry) => entry.characterId) ?? []);
  const entries: Entry[] = [
    ...party.map((character) => ({ character, npc: false, now: true })),
    ...npcSheets
      .filter((character) => !character.archivedAt)
      .map((character) => ({
        character,
        npc: true,
        now: fighting.has(character.id) || featured.includes(character.id),
      })),
  ];
  const term = normalize(query.trim());
  const found = entries.filter((entry) => normalize(entry.character.name).includes(term));
  const now = found.filter((entry) => entry.now);
  const rest = found.filter((entry) => !entry.now);
  return (
    <Card>
      <CardTitle
        title="Humanidade"
        description="O quanto cada um ainda se sente gente. Só você vê os números."
      />
      <Fold title="Como funciona">
        <AppText variant="small">{CP_HUMANITY_GM_HELP}</AppText>
      </Fold>
      {entries.length === 0 ? (
        <AppText variant="muted">
          Nenhum personagem na campanha e nenhum NPC de ficha completa na Biblioteca.
        </AppText>
      ) : null}
      {entries.length > 6 ? (
        <Field
          label="Buscar pelo nome"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          placeholder="Personagem ou NPC"
        />
      ) : null}
      {now.map((entry) => (
        <HumanityRow key={entry.character.id} entry={entry} />
      ))}
      {rest.length && !term ? (
        <Button
          label={showAll ? 'Esconder os outros NPCs' : `Outros NPCs (${rest.length})`}
          variant="ghost"
          onPress={() => setShowAll(!showAll)}
        />
      ) : null}
      {showAll || term
        ? rest.map((entry) => <HumanityRow key={entry.character.id} entry={entry} />)
        : null}
      {entries.length && !found.length ? (
        <AppText variant="muted">Ninguém com esse nome.</AppText>
      ) : null}
    </Card>
  );
}

function HumanityRow({ entry: { character, npc } }: { entry: Entry }) {
  const [open, setOpen] = useState(false);
  const sheet = cyberpunkSheetSchema.safeParse(character.sheet).data;
  if (!sheet)
    return (
      <View style={styles.entry}>
        <AppText variant="muted">{character.name}: a ficha não é do Cyberpunk RED.</AppText>
      </View>
    );
  const derived = computeCyberpunkDerived(sheet);
  const sign = humanitySign(sheet);
  return (
    <View style={styles.entry}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${character.name}, Humanidade ${sheet.humanity.current} de ${derived.humanityMax}`}
        style={styles.head}
      >
        <View style={{ flex: 1 }}>
          <AppText style={{ fontFamily: fonts.sansMedium }}>{character.name}</AppText>
          <AppText variant="small">
            {npc ? 'NPC de ficha completa' : `Jogador: ${character.ownerName}`}
          </AppText>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <AppText style={{ fontFamily: fonts.sansSemiBold }}>
            {sheet.humanity.current} / {derived.humanityMax}
          </AppText>
          <Badge
            label={derived.cyberpsycho ? 'Cyberpsicose' : `Faixa ${humanityBand(sheet)} de 5`}
            tone={
              sign.tone === 'danger' ? 'danger' : sign.tone === 'uneasy' ? 'warning' : 'success'
            }
          />
        </View>
        <ChevronDown
          size={18}
          color={colors.fgMuted}
          style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
        />
      </Pressable>
      {open ? <HumanityDetail character={character} sheet={sheet} /> : null}
    </View>
  );
}

function HumanityDetail({
  character,
  sheet,
}: {
  character: PartyCharacter;
  sheet: CyberpunkSheet;
}) {
  const { campaign, canManage, refresh } = useGmTable();
  const router = useRouter();
  const derived = computeCyberpunkDerived(sheet);
  const band = humanityBand(sheet);
  const bands = humanityBandsForGm(sheet.stats.emp);
  const resource = (key: string) => {
    const item = character.resources.find((entry) => entry.key === key);
    return item ? `${item.current} / ${item.max ?? '—'}` : '—';
  };
  const facts = [
    ['Empatia (EMP)', `${derived.stats.emp} (de ${sheet.stats.emp})`],
    ['PV', resource(CYBERPUNK_RESOURCE_KEYS.health)],
    ['Armadura (SP)', `corpo ${derived.sp.body}, cabeça ${derived.sp.head}`],
    ['Sorte', resource(CYBERPUNK_RESOURCE_KEYS.luck)],
    ['Implantes', String(sheet.cyberware.length)],
  ];
  return (
    <View style={{ gap: spacing[2] }}>
      {facts.map(([label, value]) => (
        <View key={label} style={styles.fact}>
          <AppText variant="small">{label}</AppText>
          <AppText variant="small" style={{ color: colors.fg }}>
            {value}
          </AppText>
        </View>
      ))}
      <AppText variant="small">O jogador lê: “{humanitySign(sheet).text}”</AppText>
      {sheet.cyberware.length ? (
        <AppText variant="small">
          {sheet.cyberware
            .map((piece) => `${piece.name}${piece.humanityLost ? ` (−${piece.humanityLost})` : ''}`)
            .join(' · ')}
        </AppText>
      ) : null}
      <Fold title="A conta da máxima e o que a terapia devolve">
        <HumanityAccountView sheet={sheet} />
      </Fold>
      {canManage ? (
        <Adjust
          // Outro valor gravado (aqui, no site ou pela ficha): os campos recomeçam dele.
          key={`${sheet.humanity.current}/${derived.humanityMax}/${sheet.humanity.maxOverride ?? ''}`}
          character={character}
          current={sheet.humanity.current}
          max={derived.humanityMax}
          account={humanityAccount(sheet)}
          onSaved={refresh}
        />
      ) : null}
      <Fold title="As frases de cada faixa">
        {bands.map((item, index) => (
          <AppText
            key={item.text}
            variant="small"
            style={index === band ? { color: colors.fgAccent } : undefined}
          >
            {index === 0 ? `Acima de ${bands[1]?.from ?? 0}` : `${item.from} ou menos`}: “
            {item.text}”
          </AppText>
        ))}
        <AppText variant="small">
          Abaixo de 0: cyberpsicose. Você conduz o personagem até ele se recuperar.
        </AppText>
      </Fold>
      <Fold title={`Histórico de ajustes (${sheet.humanity.log.length})`}>
        {sheet.humanity.log.length ? (
          sheet.humanity.log.map((item, index) => (
            <AppText key={`${item.at}-${index}`} variant="small">
              {new Date(item.at).toLocaleString('pt-BR', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}
              : {item.text}
            </AppText>
          ))
        ) : (
          <AppText variant="small">Nenhum ajuste ainda.</AppText>
        )}
      </Fold>
      <Button
        label="Abrir a ficha"
        variant="ghost"
        icon={<UserRound size={16} color={colors.fgSecondary} />}
        onPress={() => router.push(`/personagem/${character.id}?campanha=${campaign.id}`)}
      />
    </View>
  );
}

function Adjust({
  character,
  current,
  max,
  account,
  onSaved,
}: {
  character: PartyCharacter;
  current: number;
  max: number;
  account: ReturnType<typeof humanityAccount>;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const { fail } = useGmTable();
  const [currentText, setCurrentText] = useState(String(current));
  const [maxText, setMaxText] = useState(String(max));
  const [reason, setReason] = useState('');
  const markSaved = useUnsavedDraft({ currentText, maxText });
  useUnsavedWork(reason.trim() !== '');
  const [busy, setBusy] = useState(false);
  const wantedMax = parseWhole(maxText, 0, MAX_HUMANITY) ?? undefined;
  const wanted = parseWhole(currentText, -200, wantedMax ?? max) ?? undefined;
  const changed = wanted !== current || wantedMax !== max;
  const problem =
    wantedMax === undefined
      ? `A máxima vai de 0 a ${MAX_HUMANITY}.`
      : wanted === undefined
        ? `A atual vai de −200 a ${wantedMax}.`
        : null;

  /** `byBook`: apaga a máxima escolhida por você e volta à conta do livro. */
  const apply = async (byBook = false) => {
    if (!byBook && (wanted === undefined || wantedMax === undefined)) return;
    Keyboard.dismiss();
    setBusy(true);
    try {
      const client = getSupabase();
      // Lê a ficha de agora (alguém pode ter mexido) e grava com a versão dela.
      const state = await getCharacterSheetState(client, character.id);
      const fresh = cyberpunkSheetSchema.safeParse(state?.sheet).data;
      if (!state || !fresh) throw new Error('Ficha não encontrada.');
      const next = gmSetHumanity(
        fresh,
        byBook
          ? { max: null }
          : {
              ...(wanted === undefined || wanted === current ? {} : { current: wanted }),
              ...(wantedMax === undefined || wantedMax === max ? {} : { max: wantedMax }),
            },
        reason,
      );
      if (next !== fresh) {
        // `full`: o mestre manda os números de verdade (sem ele o banco mantém os guardados).
        await saveCharacterSheet(client, character.id, state.version, {
          sheet: { ...next, humanity: { ...next.humanity, full: true } },
        });
        toast({ tone: 'success', title: `Humanidade de ${character.name} ajustada` });
      }
      markSaved();
      setReason('');
      await onSaved();
    } catch (error) {
      fail('O ajuste não foi salvo', error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.adjust}>
      <View style={styles.fact}>
        <AppText variant="muted">Atual</AppText>
        <NumberInput
          label={`Humanidade atual de ${character.name}`}
          value={currentText}
          onChangeText={setCurrentText}
          invalid={wanted === undefined}
          width={80}
        />
        <AppText variant="muted">Máxima</AppText>
        <NumberInput
          label={`Humanidade máxima de ${character.name}`}
          value={maxText}
          onChangeText={setMaxText}
          invalid={wantedMax === undefined}
          width={80}
        />
      </View>
      <AppText variant="small">{account.origin}</AppText>
      {problem ? (
        <AppText variant="small" style={{ color: '#EC9384' }} accessibilityLiveRegion="polite">
          {problem}
        </AppText>
      ) : null}
      <Field
        label="Motivo (obrigatório)"
        value={reason}
        onChangeText={setReason}
        maxLength={200}
        placeholder="Ex.: trauma na cena do porto"
      />
      <Button
        label="Ajustar Humanidade"
        loading={busy}
        disabled={!reason.trim() || !changed || problem !== null}
        onPress={() => void apply()}
      />
      {account.manual ? (
        <Button
          variant="ghost"
          label={`Voltar ao cálculo do livro (${account.book})`}
          disabled={busy || !reason.trim()}
          onPress={() => void apply(true)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[2],
  },
  adjust: {
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.sunken,
  },
  entry: {
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
});
