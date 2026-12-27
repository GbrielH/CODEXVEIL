import {
  CP_STATS,
  cpCyberwareGroupLabels,
  cpGearTypeLabels,
  cpStatLabels,
  findCpSkill,
  safeCyberpunkBookEntryData,
  type CpPackageOption,
  type CpWeaponData,
} from '@codexveil/rpg-systems/cyberpunk-red';
import type { ReactNode } from 'react';
import { BookText } from './book-text';

const money = (value: number) => `${value.toLocaleString('pt-BR')}eb`;

function Facts({
  items,
}: {
  items: (readonly [string, ReactNode] | null | false | '' | undefined)[];
}) {
  const shown = items.filter((item): item is readonly [string, ReactNode] => Boolean(item));
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-md border border-line bg-sunken p-4 text-sm sm:grid-cols-[auto_1fr]">
      {shown.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-fg-muted">{label}</dt>
          <dd className="text-fg">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const weaponFacts = (weapon: CpWeaponData): (readonly [string, ReactNode] | false)[] => [
  ['Perícia', findCpSkill(weapon.skill)?.label ?? weapon.skill],
  ['Dano', weapon.damage],
  weapon.magazine > 0 && ['Carregador', `${weapon.magazine} (${weapon.ammo})`],
  ['Cadência', weapon.rof],
  ['Mãos', weapon.hands],
  ['Escondível', weapon.conceal ? 'Sim' : 'Não'],
  weapon.autofire > 0 && ['Disparo automático', `até ×${weapon.autofire}`],
];

function Table({ head, rows }: { head: ReactNode[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-md border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-sunken text-fg-muted">
          <tr>
            {head.map((cell, index) => (
              <th key={index} scope="col" className="px-3 py-2 font-medium">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, column) => (
                <td key={column} className="px-3 py-2 align-top text-fg-secondary">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Page = ({ value }: { value: number }) =>
  value ? <p className="text-xs text-fg-muted">Página {value}</p> : null;

/** Entradas do pacote do Cyberpunk RED; todo o texto vem do exemplar importado pelo usuário. */
export function CyberpunkEntryView({
  kind,
  data,
  showHumanity,
}: {
  kind: string;
  data: unknown;
  /** O custo em Humanidade de cada implante é segredo do mestre (e do dono do livro). */
  showHumanity: boolean;
}) {
  const wrap = (page: number, children: ReactNode) => (
    <div className="flex flex-col gap-5">
      <Page value={page} />
      {children}
    </div>
  );
  if (kind === 'section' || kind === 'cp_gm') {
    const entry = safeCyberpunkBookEntryData(kind, data);
    if (entry) return wrap(entry.page, <BookText body={entry.body} />);
  }
  if (kind === 'cp_gear') {
    const entry = safeCyberpunkBookEntryData('cp_gear', data);
    if (entry)
      return wrap(
        entry.page,
        <>
          <Facts
            items={[
              ['Tipo', cpGearTypeLabels[entry.type]],
              ['Preço', money(entry.cost)],
              entry.armor && ['SP', entry.armor.sp],
              entry.armor && entry.armor.hp > 0 && ['PV', entry.armor.hp],
              entry.armor &&
                entry.armor.penalty > 0 && [
                  'Penalidade',
                  `−${entry.armor.penalty} em REF, DEX e MOVE`,
                ],
              entry.sdp !== undefined && ['SDP', entry.sdp],
              entry.slots !== undefined && ['Slots', entry.slots],
              ...(entry.weapon ? weaponFacts(entry.weapon) : []),
            ]}
          />
          {entry.text ? <BookText body={entry.text} /> : null}
        </>,
      );
  }
  if (kind === 'cp_cyberware') {
    const entry = safeCyberpunkBookEntryData('cp_cyberware', data);
    if (entry)
      return wrap(
        entry.page,
        <>
          <Facts
            items={[
              ['Grupo', cpCyberwareGroupLabels[entry.group]],
              [
                'Preço',
                entry.costMax > entry.cost
                  ? `${money(entry.cost)} a ${money(entry.costMax)}`
                  : money(entry.cost),
              ],
              entry.install && ['Instalação', entry.install],
              showHumanity && [
                'Humanidade',
                entry.humanity ? `${entry.humanity} na criação · ${entry.dice} em jogo` : 'Nenhuma',
              ],
              entry.gives > 0 && ['Slots oferecidos', entry.gives],
              entry.uses > 0 && ['Slots ocupados', entry.uses],
              entry.paired && ['Par', 'Precisa de duas peças'],
              ...(entry.weapon ? weaponFacts(entry.weapon) : []),
            ]}
          />
          <BookText body={entry.text} />
        </>,
      );
  }
  if (kind === 'cp_program') {
    const entry = safeCyberpunkBookEntryData('cp_program', data);
    if (entry)
      return wrap(
        entry.page,
        <>
          <Facts
            items={[
              ['Classe', entry.class],
              ['ATK / DEF', `${entry.atk} / ${entry.def}`],
              entry.ice && ['PER / SPD', `${entry.per} / ${entry.spd}`],
              ['REZ', entry.rez],
              ['Slots', entry.slots],
              ['Preço', money(entry.cost)],
            ]}
          />
          <BookText body={[entry.text, entry.icon].filter(Boolean).join('\n\n')} />
        </>,
      );
  }
  if (kind === 'cp_injury') {
    const entry = safeCyberpunkBookEntryData('cp_injury', data);
    if (entry)
      return wrap(
        entry.page,
        <>
          <Facts
            items={[
              ['Local', entry.location === 'head' ? 'Cabeça' : 'Corpo'],
              ['Rolagem (2d6)', entry.roll],
              entry.quickFix && ['Reparo rápido', entry.quickFix],
              entry.treatment && ['Tratamento', entry.treatment],
            ]}
          />
          <BookText body={entry.text} />
        </>,
      );
  }
  if (kind === 'cp_lifepath') {
    const entry = safeCyberpunkBookEntryData('cp_lifepath', data);
    if (entry)
      return wrap(
        entry.page,
        <Table
          head={[`1d${entry.die}`, entry.columns.join(' · ') || 'Resultado']}
          rows={entry.options.map((option) => [
            option.min === option.max ? option.min : `${option.min}–${option.max}`,
            option.text,
          ])}
        />,
      );
  }
  if (kind === 'cp_table') {
    const entry = safeCyberpunkBookEntryData('cp_table', data);
    if (entry)
      return wrap(
        entry.page,
        <Table
          head={['', ...entry.columns.map((limit) => `até ${limit} m`)]}
          rows={entry.rows.map((row) => [
            row.label,
            ...row.values.map((value) => (value === null ? '—' : value)),
          ])}
        />,
      );
  }
  if (kind === 'cp_role') {
    const entry = safeCyberpunkBookEntryData('cp_role', data);
    const list = (title: string, choices: CpPackageOption[][]) =>
      choices.length ? (
        <section>
          <h3 className="font-display text-lg">{title}</h3>
          <ul className="mt-1 list-disc pl-5 text-sm text-fg-secondary">
            {choices.map((options, index) => (
              <li key={index}>
                {options
                  .map((item) =>
                    item.quantity > 1 ? `${item.quantity} × ${item.name}` : item.name,
                  )
                  .join(' ou ')}
              </li>
            ))}
          </ul>
        </section>
      ) : null;
    if (entry)
      return wrap(
        entry.page,
        <>
          <BookText body={entry.ability} />
          <h3 className="font-display text-lg">Modelos de STATs</h3>
          <Table
            head={['1d10', ...CP_STATS.map((stat) => cpStatLabels[stat].short)]}
            rows={entry.stats.map((row, index) => [index + 1, ...row])}
          />
          {list('Armas e armadura', entry.weapons)}
          {list('Equipamento', entry.gear)}
          {list('Cyberware', entry.cyberware)}
        </>,
      );
  }
  return <p className="text-sm text-fg-muted">Esta entrada não pôde ser lida.</p>;
}
