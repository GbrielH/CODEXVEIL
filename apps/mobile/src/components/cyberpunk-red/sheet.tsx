import {
  adjustCharacterResource,
  saveCharacterSheet,
  type CharacterResource,
} from '@codexveil/database';
import {
  CP_STATS,
  CYBERPUNK_RESOURCE_KEYS,
  computeCyberpunkDerived,
  cpStatLabels,
  cpRoleHelp,
  cpRoleLabels,
  humanitySign,
  usesNet,
  type CpBook,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { rollDiceLocally } from '@codexveil/domain';
import { useRef, useState, type ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { DiceProvider, useDice } from '@/components/dice/dice';
import { Chip, ChipRow } from '@/components/ui/controls';
import { AppText, Badge } from '@/components/ui/primitives';
import { Notice } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';
import { ChromeTab, NetTab, SkillsTab } from './ability-tabs';
import { GearTab } from './gear-tab';
import { PlayTab, type CpSituation } from './play-tab';
import { ProfileTab } from './profile-tab';
import { NeonCard, Row, Stat, neon, type CpMobileApi } from './ui';

type Tab = 'jogo' | 'pericias' | 'chrome' | 'net' | 'itens' | 'ficha';

interface Props {
  character: { id: string; name: string; version: number };
  campaignId: string | null;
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

/** Ficha do Cyberpunk RED no app, com as mesmas seções e regras do site. */
export function CyberpunkMobileSheet(props: Props) {
  return (
    <DiceProvider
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
  sheet: initial,
  resources: tracks,
  book,
  canEditSheet,
  canEditPlay,
  isGm = false,
  extras,
}: Props) {
  const toast = useToast();
  const dice = useDice();
  const [sheet, setSheet] = useState(initial);
  const [resources, setResources] = useState(tracks);
  const [tab, setTab] = useState<Tab>('jogo');
  const [busy, setBusy] = useState(false);
  const [situation, setSituation] = useState<CpSituation>({
    dv: 13,
    modifier: 0,
    luck: 0,
    penalty: true,
  });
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
  const update: CpMobileApi['update'] = (change) => {
    const task = queue.current.then(async () => {
      const before = saved.current.sheet;
      const next = change(before);
      if (next === before) return true;
      setSheet(next);
      try {
        const result = await saveCharacterSheet(
          getSupabase(),
          character.id,
          saved.current.version,
          { sheet: next },
        );
        saved.current.sheet = next;
        saved.current.version = result.version;
        await syncMaximums(next);
        return true;
      } catch (error) {
        setSheet(before);
        fail('A ficha não foi salva', error);
        return false;
      }
    });
    queue.current = task;
    return task;
  };

  const derived = computeCyberpunkDerived(sheet);
  const track = (key: string) => resources.find((item) => item.key === key) ?? null;
  const api: CpMobileApi = {
    sheet,
    derived,
    book,
    hp: track(CYBERPUNK_RESOURCE_KEYS.health)?.current ?? derived.maxHp,
    luck: track(CYBERPUNK_RESOURCE_KEYS.luck),
    canPlay: canEditPlay,
    canEdit: canEditSheet,
    busy,
    roll: async (expression, label) => {
      const shown = await dice?.roll({ expression, label });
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
  };
  const tabs: { value: Tab; label: string }[] = [
    { value: 'jogo', label: 'Jogo' },
    { value: 'pericias', label: 'Perícias' },
    { value: 'chrome', label: 'Chrome' },
    ...(usesNet(sheet) ? [{ value: 'net' as const, label: 'NET' }] : []),
    { value: 'itens', label: 'Equipamento' },
    { value: 'ficha', label: 'Ficha e evolução' },
  ];
  const shared = { api, situation, onSituation: setSituation };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={{ padding: spacing[4], gap: spacing[4], paddingBottom: spacing[10] }}
      keyboardShouldPersistTaps="handled"
    >
      <NeonCard>
        <AppText variant="eyebrow" style={{ color: neon.cyan }}>
          {sheet.roles
            .map(
              (item) =>
                `${cpRoleLabels[item.role].name} (${cpRoleHelp[item.role].term.split(': ')[1]}) · posto ${item.rank}`,
            )
            .join(' · ')}
        </AppText>
        <AppText variant="title">{character.name}</AppText>
        <Row>
          {CP_STATS.map((stat) => {
            const value = derived.stats[stat];
            return (
              <Stat
                key={stat}
                label={`${cpStatLabels[stat].short} · ${cpStatLabels[stat].name}`}
                value={value === sheet.stats[stat] ? value : `${value} (${sheet.stats[stat]})`}
              />
            );
          })}
        </Row>
        <Row>
          {isGm ? (
            <Badge
              label={`Mestre: Humanidade ${derived.humanity}/${derived.humanityMax}`}
              tone={derived.humanity < 10 ? 'danger' : 'neutral'}
            />
          ) : (
            <Badge
              label={humanitySign(sheet).text}
              tone={humanitySign(sheet).tone === 'calm' ? 'neutral' : 'warning'}
            />
          )}
          {derived.armorPenalty ? (
            <Badge tone="warning" label={`Armadura: −${derived.armorPenalty} em REF, DEX e MOVE`} />
          ) : null}
        </Row>
      </NeonCard>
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
            selected={tab === item.value}
            onPress={() => setTab(item.value)}
          />
        ))}
      </ChipRow>
      {tab === 'pericias' ? (
        <SkillsTab {...shared} />
      ) : tab === 'chrome' ? (
        <ChromeTab api={api} />
      ) : tab === 'net' && usesNet(sheet) ? (
        <NetTab {...shared} />
      ) : tab === 'itens' ? (
        <GearTab api={api} />
      ) : tab === 'ficha' ? (
        <>
          <ProfileTab api={api} />
          {extras}
        </>
      ) : (
        <PlayTab {...shared} />
      )}
    </ScrollView>
  );
}
