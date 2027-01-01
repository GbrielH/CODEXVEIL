'use client';

import {
  adjustCharacterResource,
  getCharacterSheetState,
  listCharacterResources,
  saveCharacterSheet,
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
  usesNet as usesNetByRoleOrDeck,
  withoutMoneyNote,
  woundState,
  type CpBook,
  type CpSheetTab,
  type CpStat,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { isAppError, rollDiceLocally } from '@codexveil/domain';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { Portrait } from '@/components/characters/portrait';
import { PortraitCard } from '@/components/characters/portrait-card';
import { TokenImageCard } from '@/components/characters/token-image-card';
import { DiceProvider, useDice } from '@/components/dice/dice-roller';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { CheckboxField } from '@/components/ui/field';
import { Tabs } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { NetTab, SkillsTab } from './ability-tabs';
import type { CpSheetApi } from './api';
import { BodySwapCard, BodySwapEntry } from './body-swap';
import { CharacterTab, EvolutionTab } from './character-tab';
import { CP_CONTACT_TAB } from '@codexveil/database';
import { Contacts } from './contacts';
import { CromoTab } from './cromo-tab';
import { GearTab } from './gear-tab';
import { StickySheetBar } from './sticky-bar';
import { VehiclesTab } from './vehicles-tab';
import { CheckResult, PlayTab, useCheck, type CpCheckEntry, type CpSituation } from './play-tab';

interface Props {
  character: {
    id: string;
    name: string;
    version: number;
    campaign: { id: string; name: string } | null;
    portraitPath: string | null;
    portraitUrl: string | null;
  };
  sheet: CyberpunkSheet;
  resources: CharacterResource[];
  /** Livro liberado na campanha ou importado pelo dono (vazio quando não há). */
  book: CpBook;
  permissions: { canEditSheet: boolean; canEditPlay: boolean; isGm?: boolean };
  variant?: 'full' | 'campaign';
  /** Ficha de NPC/Inimigo do mestre: as rolagens vão para a campanha dela. */
  npc?: { campaignId: string } | null;
  /** Excluir a ficha: só na aba Evolução. */
  deleteCard?: ReactNode;
}

/** Ficha do Cyberpunk RED: as abas de `CP_SHEET_TABS`, iguais no site e no app. */
export function CyberpunkSheetScreen(props: Props) {
  const { npc = null, character } = props;
  // O mestre rola pelo NPC sem entregar nada: oculto até ele querer mostrar à mesa.
  const [open, setOpen] = useState(false);
  return (
    <DiceProvider
      systemId="cyberpunk-red"
      campaignId={
        npc
          ? npc.campaignId
          : props.variant === 'campaign'
            ? (character.campaign?.id ?? null)
            : null
      }
      characterId={npc ? null : character.id}
      speaker={npc ? { name: character.name, secret: !open } : null}
      enabled={props.permissions.canEditPlay}
      sessionGate={!npc && props.variant === 'campaign'}
    >
      {npc ? (
        <div className="mb-4 rounded-md border border-line bg-sunken p-3">
          <CheckboxField
            id="npc-rolagem-aberta"
            label="Mostrar as rolagens deste NPC aos jogadores"
            description="Desligado: só você vê, no mural da campanha. Ligado: aparecem para a mesa com o nome dele."
            checked={open}
            onChange={(event) => setOpen(event.target.checked)}
          />
        </div>
      ) : null}
      <SheetBody {...props} />
    </DiceProvider>
  );
}

function SheetBody({
  character,
  sheet: initial,
  resources: tracks,
  book,
  permissions,
  npc = null,
  deleteCard,
}: Props) {
  const { toast } = useToast();
  const dice = useDice();
  const [sheet, setSheet] = useState(initial);
  const [resources, setResources] = useState(tracks);
  const [tab, setTab] = useState<CpSheetTab | 'contatos'>('jogo');
  const hasAgenda = Boolean(
    character.campaign && !npc && !permissions.isGm && permissions.canEditPlay,
  );
  const [busy, setBusy] = useState(false);
  const [situation, setSituation] = useState<CpSituation>({
    dv: 13,
    modifier: 0,
    luck: 0,
    penalty: true,
    secret: false,
    active: [],
  });
  // Histórico de testes da sessão: guardado na aba do navegador (some ao fechá-la).
  const historyKey = `codexveil:cp-rolagens:${character.id}`;
  const [checks, setChecks] = useState<CpCheckEntry[]>([]);
  useEffect(() => {
    // Depois da hidratação (o servidor não tem o histórico da aba).
    const timer = window.setTimeout(() => {
      try {
        setChecks(JSON.parse(window.sessionStorage.getItem(historyKey) ?? '[]') as CpCheckEntry[]);
      } catch {
        // Histórico ilegível: começa vazio.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [historyKey]);
  const record = (entry: CpCheckEntry) =>
    setChecks((current) => {
      const next = [entry, ...current].slice(0, 30);
      try {
        window.sessionStorage.setItem(historyKey, JSON.stringify(next));
      } catch {
        // Sem armazenamento: o histórico vale só enquanto a ficha estiver aberta.
      }
      return next;
    });
  const clearChecks = () => {
    setChecks([]);
    try {
      window.sessionStorage.removeItem(historyKey);
    } catch {
      // Sem armazenamento: nada guardado para apagar.
    }
  };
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
  /** Adota a ficha e as trilhas do banco. `false` quando ela não existe mais para esta pessoa. */
  const pull = async (): Promise<boolean> => {
    const client = getSupabaseBrowserClient();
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
      const result = await saveCharacterSheet(
        getSupabaseBrowserClient(),
        character.id,
        saved.current.version,
        {
          sheet: next,
        },
      );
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
  const update: CpSheetApi['update'] = (change) => {
    const task = queue.current.then(() => save(change, true));
    queue.current = task;
    return task;
  };
  // O mestre mandou edinhos ou mexeu na ficha: ela se atualiza sozinha.
  const onRemoteChange = useEffectEvent(async () => {
    await queue.current;
    const state = await getCharacterSheetState(getSupabaseBrowserClient(), character.id);
    if (state && state.version > saved.current.version) await pull();
  });
  useEffect(
    () =>
      subscribeToChanges(
        getSupabaseBrowserClient(),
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
  const api: CpSheetApi = {
    name: character.name,
    characterId: character.id,
    sheet,
    derived,
    book,
    hp,
    luck: luckTrack,
    canPlay: permissions.canEditPlay,
    canEdit: permissions.canEditSheet,
    busy,
    roll: async (expression, label) => {
      const shown = await dice?.roll({ expression, label, secret: situation.secret });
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
    record,
    clearChecks,
    goTo: (next) => {
      setTab(next);
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    },
  };
  const wound = cpWoundLabels[woundState(hp, derived.maxHp)];
  const penalties = penaltyParts(sheet, hp, derived.maxHp);
  const move = moveNow(sheet, hp, derived.maxHp);
  const sign = humanitySign(sheet);
  const band = humanityBand(sheet);
  const speed = speedwareOf(sheet);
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
  const tabProps = { api, situation, onSituation: setSituation };
  const usesNet = (current: CyberpunkSheet) =>
    usesNetByRoleOrDeck(current) || ownedDecks(current).length > 0;
  const statCheck = useCheck(tabProps);
  const rollStat = (stat: CpStat) =>
    statCheck.test(cpStatLabels[stat].name, derived.stats[stat], [
      { label: cpStatLabels[stat].name, value: derived.stats[stat] },
    ]);
  const card = useRef<HTMLElement>(null);
  const initiative = `1d10 ${derived.initiative >= 0 ? '+' : '−'} ${Math.abs(derived.initiative)}`;
  const content: Record<CpSheetTab | 'contatos', ReactNode> = {
    contatos: hasAgenda ? <Contacts key={character.id} characterId={character.id} /> : null,
    jogo: <PlayTab {...tabProps} />,
    pericias: <SkillsTab {...tabProps} />,
    cromo: <CromoTab api={api} />,
    net: <NetTab {...tabProps} selectDeck={selectDeck} />,
    equipamento: <GearTab api={api} />,
    veiculos: <VehiclesTab api={api} />,
    personagem: (
      <>
        <CharacterTab api={api} />
        {permissions.canEditSheet ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <PortraitCard
              characterId={character.id}
              name={character.name}
              portraitPath={character.portraitPath}
              portraitUrl={character.portraitUrl}
              version={() => saved.current.version}
              onVersion={(version) => {
                saved.current.version = version;
              }}
              description="A foto do personagem: aparece no topo da ficha, na lista de personagens e na mesa. Gere com o prompt acima (Personagem) ou os da aba Cromo. PNG, JPEG ou WebP, até 5 MB."
            />
            <TokenImageCard characterId={character.id} portraitUrl={character.portraitUrl} />
          </div>
        ) : null}
      </>
    ),
    evolucao: <EvolutionTab api={api} deleteCard={deleteCard} />,
  };

  return (
    <div className={`cp-theme cp-strain-${derived.cyberpsycho ? 6 : band} flex flex-col gap-6`}>
      {permissions.isGm ? (
        <BodySwapEntry isGm campaignId={npc?.campaignId ?? character.campaign?.id ?? null}>
          {npc || character.campaign ? (
            <BodySwapCard
              campaignId={npc?.campaignId ?? character.campaign!.id}
              character={character}
              isBody={Boolean(npc)}
              onDone={api.refresh}
            />
          ) : null}
        </BodySwapEntry>
      ) : null}
      {/* Números sempre parados e legíveis: quem falha com a mente é o boneco da aba Cromo. */}
      <header ref={card} className="cp-grid rounded-lg border border-line p-5">
        {character.portraitUrl ? (
          <Portrait
            name={character.name}
            url={character.portraitUrl}
            size="lg"
            zoomable
            className="float-right ml-4"
          />
        ) : null}
        <p className="eyebrow">
          {sheet.roles
            .map(
              (item) =>
                `${cpRoleLabels[item.role].name} (${cpRoleHelp[item.role].term.split(': ')[1]}) · posto ${item.rank}`,
            )
            .join(' · ')}
        </p>
        <h2 className="mt-1 text-3xl">{character.name}</h2>
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <HeaderStat
            label="Pontos de Vida"
            value={`${hp} / ${derived.maxHp}`}
            note={wound.name}
            tone={hp <= derived.seriousThreshold ? 'danger' : 'neutral'}
          />
          <HeaderStat
            label="Proteção (SP)"
            value={`${derived.sp.body} corpo · ${derived.sp.head} cabeça`}
            note={
              derived.sp.head === 0
                ? 'Cabeça sem proteção'
                : 'Não somam: vale a maior (vestida ou implantada)'
            }
            tone={derived.sp.head === 0 ? 'warning' : 'neutral'}
          />
          <HeaderStat
            label="Sorte"
            value={`${luck} / ${derived.stats.luck}`}
            note="Somam nos testes; enchem a cada sessão"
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
          <HeaderStat
            label={permissions.isGm ? 'Humanidade (mestre)' : 'Como você se sente'}
            value={permissions.isGm ? `${derived.humanity} / ${derived.humanityMax}` : sign.text}
            tone={
              permissions.isGm
                ? derived.humanity < 10
                  ? 'danger'
                  : 'neutral'
                : sign.tone === 'calm'
                  ? 'neutral'
                  : 'warning'
            }
            small={!permissions.isGm}
          />
        </dl>
        <StatRollGrid api={api} checks={checks} onRoll={rollStat} />
        {penalties.length || move.reduced ? (
          <div className="mt-3 flex flex-wrap gap-2" aria-label="Penalidades de agora">
            {penalties.map((part) => (
              <Badge key={part.label} tone="danger">
                {part.label}: {signed(part.value)} em todos os testes e ataques
              </Badge>
            ))}
            {move.reduced ? (
              <Badge tone="danger">
                Movimento {move.move} ({move.meters} m por turno)
              </Badge>
            ) : null}
          </div>
        ) : null}
        {derived.armorPenalty ? (
          <div className="mt-3">
            <Badge tone="warning">
              Armadura: −{derived.armorPenalty} em Reflexos, Destreza e Movimento
            </Badge>
          </div>
        ) : null}
      </header>
      <StickySheetBar
        api={api}
        name={character.name}
        watch={card}
        checks={checks}
        onRoll={rollStat}
        stats={[
          {
            label: 'PV',
            value: `${hp}/${derived.maxHp}`,
            title: `Pontos de Vida: ${wound.name}`,
            alert: hp <= derived.seriousThreshold,
          },
          {
            label: 'SP',
            value: `${derived.sp.body} corpo · ${derived.sp.head} cabeça`,
            title: 'Proteção da armadura no corpo e na cabeça',
            alert: derived.sp.head === 0,
          },
          {
            label: 'Sorte',
            value: `${luck}/${derived.stats.luck}`,
            title: 'Pontos que somam nos testes; enchem a cada sessão',
          },
          ...(penalties.length
            ? [
                {
                  label: 'Ferido',
                  value: signed(penalties.reduce((total, part) => total + part.value, 0)),
                  title: `Já descontado em todos os testes: ${penalties.map((part) => `${part.label} ${signed(part.value)}`).join(', ')}`,
                  alert: true,
                },
              ]
            : []),
          { label: 'Iniciativa', value: initiative, title: initiativeBreakdown(sheet) },
          {
            label: 'Dinheiro',
            value: `${sheet.money.toLocaleString('pt-BR')}eb`,
            title: 'Eurodólares',
          },
        ]}
        feeling={
          permissions.isGm
            ? {
                label: 'Humanidade (mestre)',
                text: `${derived.humanity} / ${derived.humanityMax}`,
                alert: derived.humanity < 10,
              }
            : { label: 'Como você se sente', text: sign.text, alert: sign.tone !== 'calm' }
        }
      />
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
        onValueChange={(value) => setTab(value as CpSheetTab | 'contatos')}
        items={[...cpSheetTabs(usesNet(sheet)), ...(hasAgenda ? [CP_CONTACT_TAB] : [])].map(
          (item) => ({
            value: item.value,
            label: item.label,
            content: (
              <div className="cp-tab-glitch flex flex-col gap-4">
                <p className="text-sm text-fg-muted">{item.hint}</p>
                {content[item.value]}
              </div>
            ),
          }),
        )}
      />
    </div>
  );
}

/** Número do topo da ficha: só leitura, para olhar de relance durante o jogo. */
/** STATs do card fixo: clicar rola STAT + 1d10 com o "Próximo teste" (DV, modificador, Sorte). */
function StatRollGrid({
  api,
  checks,
  onRoll,
}: {
  api: CpSheetApi;
  checks: CpCheckEntry[];
  onRoll: (stat: CpStat) => void;
}) {
  const { sheet, derived, busy } = api;
  return (
    <>
      <ul
        className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-5 xl:grid-cols-10"
        aria-label="Atributos (STATs): clique para rolar"
      >
        {CP_STATS.map((stat) => (
          <li key={stat}>
            <button
              type="button"
              disabled={!api.canPlay || busy}
              title={`${cpStatLabels[stat].hint} Clique para rolar ${cpStatLabels[stat].name} + 1d10.`}
              onClick={() => onRoll(stat)}
              className="w-full rounded-md border border-line bg-sunken px-2 py-1.5 text-center transition-colors hover:border-line-strong hover:bg-hover disabled:cursor-default disabled:hover:bg-sunken"
            >
              <span className="block truncate text-[0.7rem] text-fg-muted">
                {cpStatLabels[stat].name}
              </span>
              <span
                className={`tabular block text-base leading-tight ${derived.stats[stat] !== sheet.stats[stat] ? 'text-fg-brand' : 'text-fg'}`}
              >
                {derived.stats[stat]}
              </span>
              {derived.stats[stat] !== sheet.stats[stat] ? (
                <span className="block text-[0.65rem] text-fg-muted">base {sheet.stats[stat]}</span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
      {checks[0] ? (
        <div className="mt-3 rounded-md border border-line bg-sunken/70 px-3 py-2">
          <p className="mb-1 text-[0.65rem] tracking-[0.18em] text-fg-muted uppercase">
            Última rolagem
          </p>
          <CheckResult check={checks[0].check} parts={checks[0].parts} secret={checks[0].secret} />
        </div>
      ) : null}
    </>
  );
}

function HeaderStat({
  label,
  value,
  note,
  tone = 'neutral',
  small = false,
}: {
  label: string;
  value: string;
  note?: string;
  tone?: 'neutral' | 'warning' | 'danger';
  small?: boolean;
}) {
  return (
    <div className="rounded-md border border-line bg-sunken p-3">
      <dt className="text-xs text-fg-muted">{label}</dt>
      <dd
        className={
          (small ? 'text-sm leading-snug ' : 'tabular text-lg ') +
          (tone === 'neutral' ? 'text-fg' : 'text-fg-brand')
        }
      >
        {value}
        {note ? <span className="block text-xs text-fg-muted">{note}</span> : null}
      </dd>
    </div>
  );
}
