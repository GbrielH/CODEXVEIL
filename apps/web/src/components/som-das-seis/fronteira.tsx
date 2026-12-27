'use client';

import {
  SDS_ADVENTURES,
  SDS_ANIMALS,
  SDS_CRIMES,
  SDS_CRITICAL_FAIL,
  SDS_CRITICAL_HIT,
  SDS_DRUNK,
  SDS_ELEVEN_TRAIN,
  SDS_GANG_MODUS,
  SDS_GANG_NAMES,
  SDS_GANG_STYLES,
  SDS_HAZARDS,
  SDS_HOSPITALITY,
  SDS_HOUSE_RULES,
  SDS_LANDSCAPES,
  SDS_LANDSCAPE_TYPES,
  SDS_NPC_ABILITIES,
  SDS_NPC_JOBS,
  SDS_NPC_NAMES,
  SDS_NPC_REACTIONS,
  SDS_NPC_TRAITS,
  SDS_PROBLEMS,
  SDS_READY_NPCS,
  SDS_RUMORS,
  SDS_SALOON_GAMES,
  SDS_SALOON_NAMES,
  SDS_SALOON_TYPES,
  SDS_SETTLEMENTS,
  SDS_SETTLEMENT_SIZES,
  SDS_SHOP_NATURE,
  SDS_SHOP_TABLES,
  SDS_SURRENDER,
  SDS_TRAVEL,
  SDS_WANTED_BOUNTIES,
  SDS_WANTED_NAMES,
  SDS_WANTED_TYPES,
  cardTableIndex,
  createDeck,
  npcStats,
  wantedBounty,
  type SdsCard,
} from '@codexveil/rpg-systems/som-das-seis';
import { useState, type ReactNode } from 'react';
import {
  HouseRule,
  PlayingCard,
  SdsConsentNotice,
  SdsCredit,
  rollD6,
  rollN,
} from '@/components/som-das-seis/ui';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';

const SECTIONS = [
  { value: 'mundo', label: 'Paisagens e cidades' },
  { value: 'gente', label: 'Gangues, procurados e problemas' },
  { value: 'viagem', label: 'Viagem e aventuras' },
  { value: 'pdj', label: 'PDJs e animais' },
  { value: 'tabelas', label: 'Tabelas de combate' },
  { value: 'trem', label: 'O Trem das Onze' },
] as const;

type Section = (typeof SECTIONS)[number]['value'];

/** Carta aleatória de um baralho completo (cada gerador puxa do seu). */
function drawCard(): SdsCard {
  const deck = createDeck();
  return deck[rollN(deck.length) - 1]!;
}

const at = <T,>(list: readonly T[], card: SdsCard) => list[cardTableIndex(card)]!;

/** Ferramentas da Juíza (capítulo “A Fronteira”): geradores por cartas e 1d66, e a aventura pronta. */
export function FronteiraPanel() {
  const [section, setSection] = useState<Section>('mundo');
  return (
    <div className="sds-theme sds-sky -m-2 flex flex-col gap-6 rounded-lg p-2 sm:-m-4 sm:p-4">
      <header>
        <p className="eyebrow">O Som das Seis · ferramentas da Juíza</p>
        <h2 className="mt-1 text-2xl">A Fronteira</h2>
        <p className="mt-2 max-w-3xl text-sm text-fg-muted">
          Puxe cartas para montar condados, cidades, saloons, gangues, procurados e encontros de
          viagem. O naipe define o tipo e o valor (Ás a Rei) define o resultado.
        </p>
      </header>
      <SdsConsentNotice compact />
      <nav className="flex flex-wrap gap-2" aria-label="Geradores">
        {SECTIONS.map((item) => (
          <Button
            key={item.value}
            size="sm"
            variant={section === item.value ? 'primary' : 'secondary'}
            aria-pressed={section === item.value}
            onClick={() => setSection(item.value)}
          >
            {item.label}
          </Button>
        ))}
      </nav>
      {section === 'mundo' ? <WorldSection /> : null}
      {section === 'gente' ? <PeopleSection /> : null}
      {section === 'viagem' ? <TravelSection /> : null}
      {section === 'pdj' ? <NpcSection /> : null}
      {section === 'tabelas' ? <TablesSection /> : null}
      {section === 'trem' ? <TrainSection /> : null}
      <HouseRule>{SDS_HOUSE_RULES.suits}</HouseRule>
      <SdsCredit />
    </div>
  );
}

function Generator({
  title,
  description,
  onDraw,
  cards,
  children,
}: {
  title: string;
  description?: string;
  onDraw: () => void;
  cards: readonly SdsCard[];
  children?: ReactNode;
}) {
  return (
    <Card>
      <CardHeader
        title={title}
        description={description}
        action={
          <Button size="sm" onClick={onDraw}>
            Puxar
          </Button>
        }
      />
      {cards.length ? (
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex gap-2">
            {cards.map((card, index) => (
              <PlayingCard key={`${card.rank}-${card.suit}-${index}`} card={card} small />
            ))}
          </div>
          <div className="min-w-0 flex-1 text-sm">{children}</div>
        </div>
      ) : (
        <p className="text-sm text-fg-subtle">Nenhuma carta puxada ainda.</p>
      )}
    </Card>
  );
}

// ------------------------------------------------------------------------- paisagens e cidades

function WorldSection() {
  const [landscape, setLandscape] = useState<SdsCard[]>([]);
  const [town, setTown] = useState<{
    card: SdsCard;
    shops: SdsCard[];
    saloonType: number;
    saloonName: SdsCard;
    game: SdsCard;
  } | null>(null);
  const [hospitality, setHospitality] = useState<SdsCard[]>([]);

  const drawTown = () => {
    const card = drawCard();
    const size = SDS_SETTLEMENT_SIZES[card.suit];
    setTown({
      card,
      shops: Array.from({ length: size.shops }, drawCard),
      saloonType: rollN(SDS_SALOON_TYPES.length) - 1,
      saloonName: drawCard(),
      game: drawCard(),
    });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Generator
        title="Paisagem"
        description="Naipe = terreno, valor = elemento."
        onDraw={() => setLandscape([drawCard()])}
        cards={landscape}
      >
        {landscape[0] ? (
          <>
            <p className="font-serif text-lg text-fg-accent">
              {at(SDS_LANDSCAPES[landscape[0].suit], landscape[0])}
            </p>
            <p className="text-fg-muted">{SDS_LANDSCAPE_TYPES[landscape[0].suit]}</p>
          </>
        ) : null}
      </Generator>
      <Generator
        title="Hospitalidade"
        description="Como a localidade recebe o grupo."
        onDraw={() => setHospitality([drawCard()])}
        cards={hospitality}
      >
        {hospitality[0] ? (
          <>
            <p className="font-serif text-lg text-fg-accent">
              {SDS_HOSPITALITY[hospitality[0].suit].name}
            </p>
            <p className="text-fg-muted">{SDS_HOSPITALITY[hospitality[0].suit].text}</p>
          </>
        ) : null}
      </Generator>
      <div className="lg:col-span-2">
        <Generator
          title="Localidade, comércio e saloon"
          description="Naipe = tamanho (e quantas cartas de comércio), valor = tipo. Sempre há um saloon."
          onDraw={drawTown}
          cards={town ? [town.card] : []}
        >
          {town ? (
            <div className="flex flex-col gap-3">
              <div>
                <p className="font-serif text-lg text-fg-accent">
                  {at(SDS_SETTLEMENTS[town.card.suit], town.card)}
                </p>
                <p className="text-fg-muted">
                  {SDS_SETTLEMENT_SIZES[town.card.suit].size}:{' '}
                  {SDS_SETTLEMENT_SIZES[town.card.suit].text}
                </p>
              </div>
              <div>
                <p className="eyebrow">Comércio ({town.shops.length})</p>
                <ul className="mt-1 flex flex-col gap-2">
                  {town.shops.map((card, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <PlayingCard card={card} small />
                      <span>
                        <strong>{at(SDS_SHOP_TABLES[0], card)}</strong> (tabela 01) ou{' '}
                        <strong>{at(SDS_SHOP_TABLES[1], card)}</strong> (tabela 02)
                        <span className="block text-fg-muted">
                          {SDS_SHOP_NATURE[card.suit].name}: {SDS_SHOP_NATURE[card.suit].text}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="eyebrow">Saloon</p>
                <p className="mt-1">
                  <strong className="font-serif text-lg text-fg-accent">
                    {at(SDS_SALOON_NAMES, town.saloonName)}
                  </strong>{' '}
                  · {SDS_SALOON_TYPES[town.saloonType]!.name}:{' '}
                  {SDS_SALOON_TYPES[town.saloonType]!.text}
                </p>
                <p className="text-fg-muted">Jogo da casa: {at(SDS_SALOON_GAMES, town.game)}</p>
                <p className="mt-1 text-xs text-fg-subtle">
                  O livro lista os tipos de saloon sem dizer como sortear: aqui o tipo é escolhido
                  ao acaso entre os quatro, e as duas tabelas de comércio aparecem para a Juíza
                  escolher.
                </p>
              </div>
            </div>
          ) : null}
        </Generator>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- gangues, procurados, problemas

function PeopleSection() {
  const [gang, setGang] = useState<SdsCard[]>([]);
  const [wanted, setWanted] = useState<{ cards: SdsCard[]; bounty: number } | null>(null);
  const [problem, setProblem] = useState<SdsCard[]>([]);
  const [rumor, setRumor] = useState<SdsCard[]>([]);

  const drawWanted = () => {
    const cards = [drawCard(), drawCard()];
    const entry = at(SDS_WANTED_BOUNTIES, cards[1]!);
    setWanted({ cards, bounty: wantedBounty(entry, [rollD6(), rollD6()]) });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Generator
        title="Gangue"
        description="1ª carta: naipe = estilo, valor = nome. 2ª carta: modus operandi."
        onDraw={() => setGang([drawCard(), drawCard()])}
        cards={gang}
      >
        {gang.length === 2 ? (
          <>
            <p className="font-serif text-lg text-fg-accent">{at(SDS_GANG_NAMES, gang[0]!)}</p>
            <p>
              {SDS_GANG_STYLES[gang[0]!.suit].name}: {SDS_GANG_STYLES[gang[0]!.suit].text}
            </p>
            <p className="text-fg-muted">{at(SDS_GANG_MODUS, gang[1]!)}</p>
          </>
        ) : null}
      </Generator>
      <Generator
        title="Procurado"
        description="1ª carta: naipe = tipo, valor = nome. 2ª carta: recompensa."
        onDraw={drawWanted}
        cards={wanted?.cards ?? []}
      >
        {wanted ? (
          <>
            <p className="font-serif text-lg text-fg-accent">
              {at(SDS_WANTED_NAMES, wanted.cards[0]!)} · ${wanted.bounty.toLocaleString('pt-BR')}
            </p>
            <p>
              {SDS_WANTED_TYPES[wanted.cards[0]!.suit].name}:{' '}
              {SDS_WANTED_TYPES[wanted.cards[0]!.suit].text}
            </p>
          </>
        ) : null}
      </Generator>
      <Generator
        title="Problema"
        description="Um gancho para a cidade."
        onDraw={() => setProblem([drawCard()])}
        cards={problem}
      >
        {problem[0] ? <p>{at(SDS_PROBLEMS, problem[0])}</p> : null}
      </Generator>
      <Generator
        title="Boato"
        description="O que se ouve no saloon."
        onDraw={() => setRumor([drawCard()])}
        cards={rumor}
      >
        {rumor[0] ? <p>{at(SDS_RUMORS, rumor[0])}</p> : null}
      </Generator>
      <Card className="lg:col-span-2">
        <CardHeader
          title="Recompensas por crime"
          description="Somadas na ficha de quem foi visto cometendo."
        />
        <ul className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {SDS_CRIMES.map((entry) => (
            <li key={entry.crime} className="flex justify-between gap-2 border-b border-line py-1">
              <span>{entry.crime}</span>
              <span className="text-fg-accent">${entry.bounty}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

// -------------------------------------------------------------------------- viagem e aventuras

function TravelSection() {
  const [travel, setTravel] = useState<SdsCard[]>([]);
  const [adventure, setAdventure] = useState<SdsCard[]>([]);
  const [table, setTable] = useState<0 | 1>(0);
  const columns = SDS_ADVENTURES[table];
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Generator
        title="Viajando pelo Oeste"
        description="A cada 6 horas de viagem, uma carta: naipe = tipo de encontro, valor = qual."
        onDraw={() => setTravel([drawCard()])}
        cards={travel}
      >
        {travel[0] ? (
          <>
            <p className="eyebrow">{SDS_TRAVEL[travel[0].suit].name}</p>
            <p className="font-serif text-lg text-fg-accent">
              {at(SDS_TRAVEL[travel[0].suit].rows, travel[0])}
            </p>
          </>
        ) : null}
      </Generator>
      <Generator
        title="Ainda mais problemas: aventura"
        description="Uma carta para cada coluna: Condenado, Situação e Empecilho."
        onDraw={() => setAdventure([drawCard(), drawCard(), drawCard()])}
        cards={adventure}
      >
        <div className="mb-2 flex gap-2">
          {([0, 1] as const).map((value) => (
            <Button
              key={value}
              size="sm"
              variant={table === value ? 'primary' : 'ghost'}
              onClick={() => setTable(value)}
            >
              Tabela {value + 1}
            </Button>
          ))}
        </div>
        {adventure.length === 3 ? (
          <dl className="flex flex-col gap-1">
            <div>
              <dt className="eyebrow">Condenado</dt>
              <dd>{at(columns.condemned, adventure[0]!)}</dd>
            </div>
            <div>
              <dt className="eyebrow">Situação</dt>
              <dd>{at(columns.situation, adventure[1]!)}</dd>
            </div>
            <div>
              <dt className="eyebrow">Empecilho</dt>
              <dd>{at(columns.obstacle, adventure[2]!)}</dd>
            </div>
          </dl>
        ) : null}
      </Generator>
    </div>
  );
}

// ---------------------------------------------------------------------------- PDJs e animais

function NpcSection() {
  const [npc, setNpc] = useState<{
    name: string;
    trait: string;
    job: string;
    reaction: string;
    rolls: string;
  } | null>(null);
  const roll66 = () => [rollD6(), rollD6()] as const;
  const generate = () => {
    const name = roll66();
    const trait = roll66();
    const job = roll66();
    const reaction = rollD6();
    setNpc({
      name: SDS_NPC_NAMES[name[0] - 1]![name[1] - 1]!,
      trait: SDS_NPC_TRAITS[trait[0] - 1]![trait[1] - 1]!,
      job: SDS_NPC_JOBS[job[0] - 1]![job[1] - 1]!,
      reaction: SDS_NPC_REACTIONS[reaction - 1]!,
      rolls: `nome ${name.join('')}, característica ${trait.join('')}, atividade ${job.join('')}, reação ${reaction}`,
    });
  };
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader
          title="Gerador de PDJ (1d66)"
          description="Nome, característica e atividade em 1d66; reação em 1d6."
          action={
            <Button size="sm" onClick={generate}>
              Gerar
            </Button>
          }
        />
        {npc ? (
          <div className="text-sm">
            <p className="font-serif text-xl text-fg-accent">{npc.name}</p>
            <p>
              {npc.job} · {npc.trait}
            </p>
            <p className="text-fg-muted">Reação: {npc.reaction}</p>
            <p className="mt-1 text-xs text-fg-subtle">Dados: {npc.rolls}</p>
          </div>
        ) : (
          <p className="text-sm text-fg-subtle">Nenhum PDJ gerado ainda.</p>
        )}
      </Card>
      <Card>
        <CardHeader
          title="Nível de Poder (NP)"
          description="PDJ comum: NPd6+6 PV, Defesa 5, ataque 1d6+NP, NP ações. Importante: NPd6+15 PV e NP+1 ações."
        />
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-fg-muted">
            <tr>
              <th className="py-1">NP</th>
              <th>PV comum</th>
              <th>PV importante</th>
              <th>Ataque</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {[1, 2, 3, 4, 5, 6].map((np) => {
              const common = npcStats(np);
              const important = npcStats(np, true);
              return (
                <tr key={np} className="border-t border-line">
                  <td className="py-1">{np}</td>
                  <td>{common.hpFormula}</td>
                  <td>{important.hpFormula}</td>
                  <td>1d6+{common.attackBonus}</td>
                  <td>
                    {common.actions} / {important.actions}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <ul className="mt-3 flex flex-col gap-1 text-xs text-fg-muted">
          {SDS_NPC_ABILITIES.map((ability) => (
            <li key={ability.name}>
              <strong className="text-fg">{ability.name}:</strong> {ability.text}
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardHeader title="Canalhas e patifes" description="Personagens do mestre já prontos para usar na mesa." />
        <ul className="flex flex-col divide-y divide-line text-sm">
          {SDS_READY_NPCS.map((npc) => (
            <li key={npc.name} className="py-2">
              <p className="font-medium">{npc.name}</p>
              <p className="text-fg-muted">
                NP {npc.np} · {npc.hp} PV · {npc.actions} ações
                {npc.defense ? ` · Defesa ${npc.defense}` : ''}. {npc.notes}
              </p>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardHeader title="Animais" description="Usam as fórmulas de NP." />
        <ul className="flex flex-col divide-y divide-line text-sm">
          {SDS_ANIMALS.map((animal) => (
            <li key={animal.name} className="py-2">
              <span className="font-medium">{animal.name}</span>{' '}
              <span className="text-fg-muted">
                NP {animal.np}. {animal.ability}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

// -------------------------------------------------------------------------- tabelas de combate

function TablesSection() {
  const lists: { title: string; dice: string; rows: readonly string[]; start?: number }[] = [
    { title: 'Acerto crítico (6 + 6)', dice: '1d6', rows: SDS_CRITICAL_HIT },
    { title: 'Falha crítica (1 + 1)', dice: '1d6', rows: SDS_CRITICAL_FAIL },
    { title: 'Mãos ao Alto (render-se)', dice: '1d6', rows: SDS_SURRENDER },
    { title: 'Nível de Porre', dice: '2d6', rows: SDS_DRUNK, start: 2 },
  ];
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {lists.map((list) => (
        <Card key={list.title}>
          <CardHeader title={list.title} description={list.dice} />
          <ol className="flex flex-col gap-1 text-sm">
            {list.rows.map((row, index) => (
              <li key={index}>
                <span className="mr-2 font-serif text-fg-accent">{index + (list.start ?? 1)}</span>
                {row}
              </li>
            ))}
          </ol>
        </Card>
      ))}
      <Card className="lg:col-span-2">
        <CardHeader title="Guia de desgraças" />
        <ul className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          {SDS_HAZARDS.map((hazard) => (
            <li key={hazard.name}>
              <strong className="text-fg-accent">{hazard.name}:</strong> {hazard.rule}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------------------ Trem das Onze

function TrainSection() {
  const [outside, setOutside] = useState<number | null>(null);
  const train = SDS_ELEVEN_TRAIN;
  return (
    <div className="flex flex-col gap-6">
      <Card ornate>
        <CardHeader
          title={train.title}
          description="Aventura pronta para jogar: o resumo, cada vagão, o que há do lado de fora e quem está no trem."
        />
        <p className="text-sm">{train.summary}</p>
        <p className="mt-2 text-sm text-fg-muted">{train.start}</p>
        <p className="mt-2 text-sm text-fg-muted">{train.betweenCars}</p>
      </Card>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {train.areas.map((area) => (
          <Card key={area.number}>
            <p className="font-serif text-lg text-fg-accent">
              {area.number}. {area.name}
            </p>
            <p className="mt-1 text-sm text-fg-muted">{area.notes}</p>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader
          title="Do lado de fora"
          description="Por onde o trem passa (1d6)."
          action={
            <Button size="sm" onClick={() => setOutside(rollD6())}>
              Rolar 1d6
            </Button>
          }
        />
        <ol className="flex flex-col gap-1 text-sm">
          {train.outside.map((place, index) => (
            <li key={place} className={outside === index + 1 ? 'font-semibold text-fg-accent' : ''}>
              {index + 1}. {place}
            </li>
          ))}
        </ol>
        <p className="mt-2 text-sm text-fg-muted">{train.outsideNote}</p>
      </Card>
      <Card>
        <CardHeader title="Personagens do trem" />
        <ul className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          {train.npcs.map((npc) => (
            <li key={npc.name} className="rounded-md border border-line p-3">
              <p className="font-medium">{npc.name}</p>
              <p className="text-fg-muted">
                NP {npc.np} · {npc.hp} PV{npc.defense ? ` · Defesa ${npc.defense}` : ''} · dano{' '}
                {npc.damage}
                {npc.actions ? ` · ${npc.actions} ações` : ''}
              </p>
              <p className="mt-1">{npc.notes}</p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
