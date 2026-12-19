'use client';

import {
  adjustCharacterResource,
  saveCharacterSheet,
  type CharacterResource,
} from '@codexveil/database';
import {
  CP_STATS,
  CYBERPUNK_RESOURCE_KEYS,
  computeCyberpunkDerived,
  cpRoleHelp,
  cpRoleLabels,
  cpStatLabels,
  humanitySign,
  usesNet,
  type CpBook,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { rollDiceLocally } from '@codexveil/domain';
import { useRef, useState } from 'react';
import { DiceProvider, useDice } from '@/components/dice/dice-roller';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Tabs } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { ChromeTab, NetTab, SkillsTab } from './ability-tabs';
import type { CpSheetApi } from './api';
import { GearTab } from './gear-tab';
import { PlayTab, type CpSituation } from './play-tab';
import { ProfileTab } from './profile-tab';

interface Props {
  character: {
    id: string;
    name: string;
    version: number;
    campaign: { id: string; name: string } | null;
  };
  sheet: CyberpunkSheet;
  resources: CharacterResource[];
  /** Livro liberado na campanha ou importado pelo dono (vazio quando não há). */
  book: CpBook;
  permissions: { canEditSheet: boolean; canEditPlay: boolean; isGm?: boolean };
  variant?: 'full' | 'campaign';
}

/** Ficha do Cyberpunk RED: jogo, perícias, chrome, NET, equipamento e evolução. */
export function CyberpunkSheetScreen(props: Props) {
  return (
    <DiceProvider
      campaignId={props.variant === 'campaign' ? (props.character.campaign?.id ?? null) : null}
      characterId={props.character.id}
      enabled={props.permissions.canEditPlay}
      sessionGate={props.variant === 'campaign'}
    >
      <SheetBody {...props} />
    </DiceProvider>
  );
}

function SheetBody({ character, sheet: initial, resources: tracks, book, permissions }: Props) {
  const { toast } = useToast();
  const dice = useDice();
  const [sheet, setSheet] = useState(initial);
  const [resources, setResources] = useState(tracks);
  const [tab, setTab] = useState('jogo');
  const [busy, setBusy] = useState(false);
  const [situation, setSituation] = useState<CpSituation>({
    dv: 13,
    modifier: 0,
    luck: 0,
    penalty: true,
  });
  // Cliques seguidos gravam em fila, sempre sobre a última versão salva.
  const saved = useRef({ sheet: initial, version: character.version, resources: tracks });
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const fail = (title: string, error: unknown) =>
    toast({
      tone: 'danger',
      title,
      description: failureMessage(error, 'Recarregue a página e tente de novo.'),
    });
  const adjust: CpSheetApi['adjust'] = async (key, operation, value) => {
    const resource = saved.current.resources.find((item) => item.key === key);
    if (!resource || value < 0) return;
    try {
      const next = await adjustCharacterResource(
        getSupabaseBrowserClient(),
        resource.id,
        operation,
        value,
      );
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
  const update: CpSheetApi['update'] = (change) => {
    const task = queue.current.then(async () => {
      const before = saved.current.sheet;
      const next = change(before);
      if (next === before) return true;
      setSheet(next);
      try {
        const result = await saveCharacterSheet(
          getSupabaseBrowserClient(),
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
  const api: CpSheetApi = {
    sheet,
    derived,
    book,
    hp: track(CYBERPUNK_RESOURCE_KEYS.health)?.current ?? derived.maxHp,
    luck: track(CYBERPUNK_RESOURCE_KEYS.luck),
    canPlay: permissions.canEditPlay,
    canEdit: permissions.canEditSheet,
    busy,
    roll: async (expression, label) => {
      const shown = await dice?.roll({ expression, label });
      return shown ? shown.dice.flatMap((group) => [...group.values]) : null;
    },
    showHumanity: Boolean(permissions.isGm),
    // O mestre vê a rolagem na mesa; o jogador só sente o efeito.
    hiddenRoll: async (expression, label) => {
      if (permissions.isGm) {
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

  return (
    <div className="cp-theme flex flex-col gap-6">
      <header className="cp-grid rounded-lg border border-line p-5">
        <p className="eyebrow">
          {sheet.roles
            .map(
              (item) =>
                `${cpRoleLabels[item.role].name} (${cpRoleHelp[item.role].term.split(': ')[1]}) · posto ${item.rank}`,
            )
            .join(' · ')}
        </p>
        <h2 className="mt-1 text-3xl">{character.name}</h2>
        <dl className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-10">
          {CP_STATS.map((stat) => {
            const value = derived.stats[stat];
            const base = sheet.stats[stat];
            return (
              <div
                key={stat}
                className="rounded-md border border-line bg-sunken p-2 text-center"
                title={cpStatLabels[stat].name}
              >
                <dt className="text-xs text-fg-muted">
                  {cpStatLabels[stat].short}
                  <span className="block truncate text-[0.65rem]">{cpStatLabels[stat].name}</span>
                </dt>
                <dd className="tabular text-lg text-fg">
                  {value}
                  {value !== base ? (
                    <span className="block text-xs text-fg-muted">base {base}</span>
                  ) : null}
                </dd>
              </div>
            );
          })}
        </dl>
        <div className="mt-3 flex flex-wrap gap-2">
          {permissions.isGm ? (
            <Badge tone={derived.humanity < 10 ? 'danger' : 'neutral'}>
              Mestre: Humanidade {derived.humanity}/{derived.humanityMax}
            </Badge>
          ) : (
            <Badge tone={humanitySign(sheet).tone === 'calm' ? 'neutral' : 'warning'}>
              {humanitySign(sheet).text}
            </Badge>
          )}
          {derived.armorPenalty ? (
            <Badge tone="warning">Armadura: −{derived.armorPenalty} em REF, DEX e MOVE</Badge>
          ) : null}
        </div>
      </header>
      {derived.cyberpsycho ? (
        <Alert tone="danger" title="Cyberpsicose">
          O personagem perdeu o controle: o mestre conduz até ele se recuperar.
        </Alert>
      ) : null}
      {!book.gear.length ? (
        <Alert tone="info" title="Sem o livro nesta ficha">
          Testes, dano e Humanidade funcionam. A loja, as lesões e a DV por distância aparecem
          quando o livro do Cyberpunk RED estiver importado e liberado.
        </Alert>
      ) : null}
      <Tabs
        label="Seções da ficha"
        value={tab}
        onValueChange={setTab}
        items={[
          {
            value: 'jogo',
            label: 'Jogo',
            content: <PlayTab api={api} situation={situation} onSituation={setSituation} />,
          },
          {
            value: 'pericias',
            label: 'Perícias',
            content: <SkillsTab api={api} situation={situation} onSituation={setSituation} />,
          },
          { value: 'chrome', label: 'Chrome', content: <ChromeTab api={api} /> },
          ...(usesNet(sheet)
            ? [
                {
                  value: 'net',
                  label: 'NET',
                  content: <NetTab api={api} situation={situation} onSituation={setSituation} />,
                },
              ]
            : []),
          { value: 'itens', label: 'Equipamento', content: <GearTab api={api} /> },
          { value: 'ficha', label: 'Ficha e evolução', content: <ProfileTab api={api} /> },
        ]}
      />
    </div>
  );
}
