import {
  adjustCharacterResource,
  characterPortraitPath,
  getCharacterSheetState,
  listCharacterResources,
  saveCharacterSheet,
  setCharacterPortrait,
  subscribeToChanges,
  type CharacterResource,
} from '@codexveil/database';
import {
  CP_STATS,
  CYBERPUNK_RESOURCE_KEYS,
  computeCyberpunkDerived,
  cyberpunkSheetSchema,
  moveNow,
  penaltyParts,
  signed,
  cpStatLabels,
  humanityBand,
  initiativeBreakdown,
  speedwareOf,
  cpRoleHelp,
  cpRoleLabels,
  cpSheetTabs,
  cpWoundLabels,
  humanitySign,
  gearSaveError,
  onlyNumbersMoved,
  ownedDecks,
  saveDeckChoice,
  usesNet,
  withoutMoneyNote,
  woundState,
  type CpBook,
  type CpSheetTab,
  type CpStat,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { isAppError, rollDiceLocally } from '@codexveil/domain';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { DiceProvider, useDice } from '@/components/dice/dice';
import { Chip, ChipRow } from '@/components/ui/controls';
import { ImageUploadButtons } from '@/components/ui/image-upload';
import { AppText, Badge } from '@/components/ui/primitives';
import { Notice } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, minTouchTarget, spacing } from '@/lib/theme';
import { NetTab, SkillsTab } from './ability-tabs';
import { BodySwapCard, BodySwapEntry } from './body-swap';
import { CharacterTab, EvolutionTab } from './character-tab';
import { CP_CONTACT_TAB } from '@codexveil/database';
import { Contacts } from './contacts';
import { CromoTab } from './cromo-tab';
import { GearTab } from './gear-tab';
import { CpBandContext } from './glitch';
import { CheckResult, PlayTab, useCheck, type CpCheckEntry, type CpSituation } from './play-tab';
import { StickySheetBar } from './sticky-bar';
import { NeonCard, Row, neon, type CpMobileApi } from './ui';
import { VehiclesTab } from './vehicles-tab';

interface Props {
  character: { id: string; name: string; version: number };
  campaignId: string | null;
  portraitPath?: string | null;
  portraitUrl?: string | null;
  onReload?: () => void;
  sheet: CyberpunkSheet;
  resources: CharacterResource[];
  /** Livro liberado na campanha ou importado pelo dono (vazio quando não há). */
  book: CpBook;
  canEditSheet: boolean;
  canEditPlay: boolean;
  /** Mestre da campanha: vê a Humanidade em números. */
  isGm?: boolean;
  extras?: ReactNode;
}

/** Ficha do Cyberpunk RED no app: as abas de `CP_SHEET_TABS`, iguais às do site. */
export function CyberpunkMobileSheet(props: Props) {
  return (
    <DiceProvider
      systemId="cyberpunk-red"
      campaignId={props.campaignId}
      characterId={props.character.id}
      enabled={props.canEditPlay}
    >
      <Body {...props} />
    </DiceProvider>
  );
}

function Body({
  character,
  campaignId,
  sheet: initial,
  resources: tracks,
  book,
  canEditSheet,
  canEditPlay,
  isGm = false,
  extras,
  portraitPath = null,
  portraitUrl = null,
  onReload,
}: Props) {
  const toast = useToast();
  const dice = useDice();
  const [sheet, setSheet] = useState(initial);
  const [resources, setResources] = useState(tracks);
  const [tab, setTab] = useState<CpSheetTab | 'contatos'>('jogo');
  const scroll = useRef<ScrollView>(null);
  const [busy, setBusy] = useState(false);
  const [situation, setSituation] = useState<CpSituation>({
    dv: 13,
    modifier: 0,
    luck: 0,
    penalty: true,
    active: [],
    secret: false,
  });
  const [checks, setChecks] = useState<CpCheckEntry[]>([]);
  // Toques seguidos gravam em fila, sempre sobre a última versão salva.
  const saved = useRef({ sheet: initial, version: character.version, resources: tracks });
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const fail = (title: string, error: unknown) =>
    toast({ tone: 'danger', title, description: failureMessage(error) });
  const adjust: CpMobileApi['adjust'] = async (key, operation, value) => {
    const resource = saved.current.resources.find((item) => item.key === key);
    if (!resource || value < 0) return;
    try {
      const next = await adjustCharacterResource(getSupabase(), resource.id, operation, value);
      saved.current.resources = saved.current.resources.map((item) =>
        item.id === next.id ? next : item,
      );
      setResources(saved.current.resources);
    } catch (error) {
      fail('Não foi possível atualizar', error);
    }
  };
  /** PV e Sorte máximos acompanham os STATs, o cyberware e a Humanidade. */
  const syncMaximums = async (next: CyberpunkSheet) => {
    const { maxHp, stats } = computeCyberpunkDerived(next);
    for (const [key, max] of [
      [CYBERPUNK_RESOURCE_KEYS.health, maxHp],
      [CYBERPUNK_RESOURCE_KEYS.luck, stats.luck],
    ] as const) {
      const resource = saved.current.resources.find((item) => item.key === key);
      if (resource && resource.max !== max) await adjust(key, 'set_max', max);
    }
  };
  /** Adota a ficha e as trilhas do banco. `false` quando ela não existe mais para esta pessoa. */
  const pull = async (): Promise<boolean> => {
    const client = getSupabase();
    const [state, fresh] = await Promise.all([
      getCharacterSheetState(client, character.id),
      listCharacterResources(client, character.id),
    ]);
    if (!state) return false;
    if (state.version < saved.current.version) return true;
    const current = cyberpunkSheetSchema.parse(state.sheet);
    saved.current = { sheet: current, version: state.version, resources: fresh };
    setSheet(current);
    setResources(fresh);
    return true;
  };
  const save = async (
    change: (current: CyberpunkSheet) => CyberpunkSheet,
    retry: boolean,
  ): Promise<boolean> => {
    const before = saved.current.sheet;
    const next = change(before);
    if (next === before) return true;
    const problem = gearSaveError(sheet, before, next);
    if (problem) {
      toast({ tone: 'warning', title: 'Equipamento não alterado', description: problem });
      return false;
    }
    setSheet(next);
    try {
      const result = await saveCharacterSheet(getSupabase(), character.id, saved.current.version, {
        sheet: next,
      });
      // O banco rola a perda do implante em segredo e devolve a ficha como ficou.
      if (result.version < saved.current.version) return true;
      const stored = withoutMoneyNote(
        result.sheet === undefined ? next : cyberpunkSheetSchema.parse(result.sheet),
      );
      saved.current.sheet = stored;
      saved.current.version = result.version;
      setSheet(stored);
      await syncMaximums(stored);
      return true;
    } catch (error) {
      setSheet(saved.current.sheet);
      // Chegou dinheiro (ou outra mudança) com a ficha aberta: a mudança vale sobre a ficha nova.
      if (isAppError(error) && error.code === 'conflict') {
        const found = await pull().catch(() => false);
        if (found && retry && onlyNumbersMoved(before, saved.current.sheet))
          return save(change, false);
        if (found) {
          toast({
            tone: 'warning',
            title: 'A ficha mudou em outro lugar',
            description: 'Ela já está atualizada aqui. Refaça a última mudança.',
          });
          return false;
        }
      }
      fail('A ficha não foi salva', error);
      return false;
    }
  };
  const update: CpMobileApi['update'] = (change) => {
    const task = queue.current.then(() => save(change, true));
    queue.current = task;
    return task;
  };
  // O mestre mandou edinhos ou mexeu na ficha: ela se atualiza sozinha.
  const onRemoteChange = useEffectEvent(async () => {
    await queue.current;
    const state = await getCharacterSheetState(getSupabase(), character.id);
    if (state && state.version > saved.current.version) await pull();
  });
  useEffect(
    () =>
      subscribeToChanges(
        getSupabase(),
        `ficha-cp:${character.id}`,
        [{ table: 'characters', filter: `id=eq.${character.id}` }],
        { onChange: () => void onRemoteChange().catch(() => undefined) },
      ),
    [character.id],
  );

  const derived = computeCyberpunkDerived(sheet);
  const track = (key: string) => resources.find((item) => item.key === key) ?? null;
  const hp = track(CYBERPUNK_RESOURCE_KEYS.health)?.current ?? derived.maxHp;
  const luckTrack = track(CYBERPUNK_RESOURCE_KEYS.luck);
  const luck = luckTrack?.current ?? 0;
  const api: CpMobileApi = {
    name: character.name,
    characterId: character.id,
    sheet,
    derived,
    book,
    hp,
    luck: luckTrack,
    canPlay: canEditPlay,
    canEdit: canEditSheet,
    busy,
    roll: async (expression, label) => {
      const shown = await dice?.roll({ expression, label, secret: situation.secret });
      return shown ? shown.dice.flatMap((group) => [...group.values]) : null;
    },
    showHumanity: isGm,
    // O mestre vê a rolagem na mesa; o jogador só sente o efeito.
    hiddenRoll: async (expression, label) => {
      if (isGm) {
        const shown = await dice?.roll({ expression, label, secret: true });
        return shown ? shown.dice.flatMap((group) => [...group.values]) : null;
      }
      return rollDiceLocally(expression)?.dice.flatMap((group) => [...group.values]) ?? null;
    },
    update,
    adjust,
    refresh: async () => {
      await queue.current;
      await pull();
    },
    run: async (action) => {
      if (busy) return;
      setBusy(true);
      try {
        await action();
      } finally {
        setBusy(false);
      }
    },
    notify: (tone, title, description) =>
      toast({ tone, title, ...(description ? { description } : {}) }),
    checks,
    record: (entry) => setChecks((current) => [entry, ...current].slice(0, 30)),
    clearChecks: () => setChecks([]),
    goTo: (next) => {
      setTab(next);
      scroll.current?.scrollTo({ y: 0, animated: true });
    },
  };
  const tabs = [
    ...cpSheetTabs(usesNet(sheet) || ownedDecks(sheet).length > 0),
    ...(campaignId && !isGm && canEditPlay ? [CP_CONTACT_TAB] : []),
  ];
  const current = tabs.find((item) => item.value === tab) ?? tabs[0]!;
  const selectDeck = (key: string) => {
    if (!api.canPlay || busy) {
      api.notify('warning', 'Aguarde a ficha ficar disponível para trocar o deck.');
      return;
    }
    void api.run(async () => {
      try {
        const result = await saveDeckChoice(key, update, () => saved.current.sheet);
        if (result) api.notify(result.tone, result.title, result.description);
      } catch {
        api.notify(
          'warning',
          'Não foi possível trocar o deck.',
          'Atualize a ficha e tente de novo.',
        );
      }
    });
  };
  const shared = { api, situation, onSituation: setSituation };
  const statCheck = useCheck(shared);
  const rollStat = (stat: CpStat) =>
    statCheck.test(cpStatLabels[stat].name, derived.stats[stat], [
      { label: cpStatLabels[stat].name, value: derived.stats[stat] },
    ]);
  // A barra do topo entra quando o que resta do card grande já cabe embaixo dela.
  const cardEnd = useRef(0);
  const barHeight = useRef(0);
  const [stuck, setStuck] = useState(false);
  const initiative = `1d10 ${derived.initiative >= 0 ? '+' : '−'} ${Math.abs(derived.initiative)}`;
  const wound = cpWoundLabels[woundState(hp, derived.maxHp)];
  const sign = humanitySign(sheet);
  const penalties = penaltyParts(sheet, hp, derived.maxHp);
  const move = moveNow(sheet, hp, derived.maxHp);
  const band = derived.cyberpsycho ? 6 : humanityBand(sheet);
  const speed = speedwareOf(sheet);

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        scrollEventThrottle={32}
        onScroll={(event) => {
          const { y } = event.nativeEvent.contentOffset;
          const next = cardEnd.current > 0 && y > cardEnd.current - barHeight.current;
          if (next !== stuck) setStuck(next);
        }}
        contentContainerStyle={{ padding: spacing[4], gap: spacing[4], paddingBottom: spacing[10] }}
        keyboardShouldPersistTaps="handled"
      >
        {isGm ? (
          <BodySwapEntry isGm campaignId={campaignId}>
            {campaignId ? <BodySwapCard api={api} campaignId={campaignId} /> : null}
          </BodySwapEntry>
        ) : null}
        <View
          onLayout={(event) => {
            const { y, height } = event.nativeEvent.layout;
            cardEnd.current = y + height;
          }}
        >
          <NeonCard>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
              {portraitUrl ? (
                <Image
                  source={{ uri: portraitUrl }}
                  accessibilityLabel={`Foto de ${character.name}`}
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 32,
                    borderWidth: 1,
                    borderColor: neon.line,
                  }}
                />
              ) : null}
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="eyebrow" style={{ color: neon.cyan }}>
                  {sheet.roles
                    .map(
                      (item) =>
                        `${cpRoleLabels[item.role].name} (${cpRoleHelp[item.role].term.split(': ')[1]}) · posto ${item.rank}`,
                    )
                    .join(' · ')}
                </AppText>
                <AppText variant="title">{character.name}</AppText>
              </View>
            </View>
            <Row>
              <HeaderStat
                label="Pontos de Vida"
                value={`${hp} / ${derived.maxHp}`}
                note={wound.name}
                alert={hp <= derived.seriousThreshold}
              />
              <HeaderStat
                label="Proteção (SP)"
                value={`${derived.sp.body} corpo · ${derived.sp.head} cabeça`}
                note={derived.sp.head === 0 ? 'Cabeça sem proteção' : 'Armadura vestida'}
                alert={derived.sp.head === 0}
              />
              <HeaderStat
                label="Sorte"
                value={`${luck} / ${derived.stats.luck}`}
                note="Para somar nos testes; enche a cada sessão"
              />
              <HeaderStat
                label="Iniciativa"
                value={initiative}
                note={`${initiativeBreakdown(sheet)}${speed?.key === 'sandevistan' ? (speed.active ? ' · Sandevistan ligado' : ' · Sandevistan desligado') : ''}`}
              />
              <HeaderStat
                label="Dinheiro"
                value={`${sheet.money.toLocaleString('pt-BR')}eb`}
                note="Eurodólares"
              />
            </Row>
            <View
              accessibilityLabel="STATs atuais"
              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[1] }}
            >
              {CP_STATS.map((stat) => {
                const changed = derived.stats[stat] !== sheet.stats[stat];
                const name = cpStatLabels[stat].name;
                return (
                  <Pressable
                    key={stat}
                    disabled={!canEditPlay || busy}
                    onPress={() => rollStat(stat)}
                    accessibilityRole="button"
                    accessibilityLabel={`Rolar ${name}: ${derived.stats[stat]}${changed ? `, base ${sheet.stats[stat]}` : ''}`}
                    style={{
                      // Duas colunas: em cinco, "Inteligência" e "Movimento" saíam cortados.
                      flexBasis: '45%',
                      flexGrow: 1,
                      minHeight: minTouchTarget,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: spacing[2],
                      paddingHorizontal: spacing[3],
                      paddingVertical: 4,
                      borderWidth: 1,
                      borderColor: neon.line,
                      borderRadius: 6,
                      backgroundColor: neon.sunken,
                    }}
                  >
                    <AppText variant="small" style={{ flexShrink: 1, fontSize: 13 }}>
                      {name}
                    </AppText>
                    <AppText
                      style={{
                        fontFamily: fonts.sansSemiBold,
                        fontSize: 18,
                        color: changed ? neon.red : undefined,
                      }}
                    >
                      {derived.stats[stat]}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
            <AppText variant="small">
              Toque num STAT para rolar STAT + 1d10 (sem perícia), com a Sorte e o modificador da
              aba Jogo.
            </AppText>
            {penalties.map((part) => (
              <Badge
                key={part.label}
                tone="danger"
                label={`${part.label}: ${signed(part.value)} em todos os testes e ataques`}
              />
            ))}
            {move.reduced ? (
              <Badge tone="danger" label={`Movimento ${move.move} (${move.meters} m por turno)`} />
            ) : null}
            {statCheck.last ? (
              <CheckResult
                check={statCheck.last.check}
                parts={statCheck.last.parts}
                secret={statCheck.last.secret}
              />
            ) : null}
            {isGm ? (
              <Badge
                label={`Mestre: Humanidade ${derived.humanity}/${derived.humanityMax}`}
                tone={derived.humanity < 10 ? 'danger' : 'neutral'}
              />
            ) : (
              <View style={{ gap: 2 }}>
                <AppText variant="small">Como você se sente</AppText>
                <AppText style={{ color: sign.tone === 'calm' ? undefined : neon.red }}>
                  {sign.text}
                </AppText>
              </View>
            )}
            {derived.armorPenalty ? (
              <Badge
                tone="warning"
                label={`Armadura: −${derived.armorPenalty} em REF, DEX e MOVE`}
              />
            ) : null}
          </NeonCard>
        </View>
        {derived.cyberpsycho ? (
          <Notice
            tone="danger"
            title="Cyberpsicose"
            message="O personagem perdeu o controle: o mestre conduz até ele se recuperar."
          />
        ) : null}
        {!book.gear.length ? (
          <Notice
            title="Sem o livro nesta ficha"
            message="Testes, dano e Humanidade funcionam. A loja, as lesões e a DV por distância aparecem quando o livro do Cyberpunk RED estiver importado e liberado."
          />
        ) : null}
        <ChipRow>
          {tabs.map((item) => (
            <Chip
              key={item.value}
              label={item.label}
              selected={current.value === item.value}
              onPress={() => setTab(item.value)}
            />
          ))}
        </ChipRow>
        <AppText variant="small">{current.hint}</AppText>
        {/* Os títulos das abas falham junto com a mente; o texto corrido fica parado. */}
        <CpBandContext.Provider value={band}>
          <View style={{ gap: spacing[4] }}>
            {current.value === 'contatos' ? (
              <Contacts key={character.id} characterId={character.id} />
            ) : current.value === 'pericias' ? (
              <SkillsTab {...shared} />
            ) : current.value === 'cromo' ? (
              <CromoTab api={api} band={band} />
            ) : current.value === 'net' ? (
              <NetTab {...shared} selectDeck={selectDeck} />
            ) : current.value === 'equipamento' ? (
              <GearTab api={api} />
            ) : current.value === 'veiculos' ? (
              <VehiclesTab api={api} />
            ) : current.value === 'personagem' ? (
              <>
                <CharacterTab api={api} />
                {canEditSheet ? (
                  <NeonCard
                    title="Foto do personagem"
                    description="Aparece no topo da ficha, na lista de personagens e na mesa. Gere com o prompt de Personagem ou os da aba Cromo."
                  >
                    <ImageUploadButtons
                      preset="portrait"
                      label="Enviar foto"
                      currentPath={portraitPath}
                      pathFor={(fileName) => characterPortraitPath(character.id, fileName)}
                      apply={async (path) => {
                        saved.current.version = await setCharacterPortrait(
                          getSupabase(),
                          character.id,
                          path,
                          saved.current.version,
                        );
                      }}
                      onDone={() => {
                        toast({ tone: 'success', title: 'Foto atualizada.' });
                        onReload?.();
                      }}
                    />
                  </NeonCard>
                ) : null}
                {extras}
              </>
            ) : current.value === 'evolucao' ? (
              <EvolutionTab api={api} />
            ) : (
              <PlayTab {...shared} />
            )}
          </View>
        </CpBandContext.Provider>
      </ScrollView>
      <StickySheetBar
        api={api}
        visible={stuck}
        checks={checks}
        onRoll={rollStat}
        onHeight={(height) => {
          barHeight.current = height;
        }}
        stats={[
          { label: 'PV', value: `${hp}/${derived.maxHp}`, alert: hp <= derived.seriousThreshold },
          {
            label: 'SP',
            value: `${derived.sp.body} corpo · ${derived.sp.head} cabeça`,
            alert: derived.sp.head === 0,
          },
          { label: 'Sorte', value: `${luck}/${derived.stats.luck}` },
          ...(penalties.length
            ? [
                {
                  label: 'Ferido',
                  value: signed(penalties.reduce((total, part) => total + part.value, 0)),
                  alert: true,
                },
              ]
            : []),
          { label: 'Iniciativa', value: initiative },
          { label: 'Dinheiro', value: `${sheet.money.toLocaleString('pt-BR')}eb` },
        ]}
        feeling={
          isGm
            ? {
                label: 'Humanidade (mestre)',
                text: `${derived.humanity}/${derived.humanityMax}`,
                alert: derived.humanity < 10,
              }
            : { label: 'Como você se sente', text: sign.text, alert: sign.tone !== 'calm' }
        }
      />
    </View>
  );
}

/** Número do topo da ficha: só leitura, para olhar de relance durante o jogo. */
function HeaderStat({
  label,
  value,
  note,
  alert = false,
}: {
  label: string;
  value: string;
  note?: string;
  alert?: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}${note ? `. ${note}` : ''}`}
      style={{
        minWidth: 96,
        flexGrow: 1,
        flexBasis: 96,
        padding: spacing[2],
        borderWidth: 1,
        borderColor: neon.line,
        borderRadius: 8,
        backgroundColor: neon.sunken,
      }}
    >
      <AppText variant="small">{label}</AppText>
      <AppText style={{ fontFamily: fonts.sansSemiBold, color: alert ? neon.red : undefined }}>
        {value}
      </AppText>
      {note ? <AppText variant="small">{note}</AppText> : null}
    </View>
  );
}
