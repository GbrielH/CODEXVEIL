import {
  ORDEM2_ATTRIBUTES,
  ORDEM2_EXAMPLE,
  ordem2AttributeLabels,
  ordem2EquipmentKindLabels,
  ordem2ProfileLabels,
  ordem2RelationGradeLabels,
  ordem2SkillLabel,
  parseOrdem2Sheet,
} from '@codexveil/rpg-systems/ordem2';
import type { ReactNode } from 'react';

const sheet = parseOrdem2Sheet(ORDEM2_EXAMPLE.sheet);
const { notes } = ORDEM2_EXAMPLE;

function Part({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div className="rounded-md border border-line bg-card/60 p-3">
      <h4 className="font-display text-base text-fg-accent">{title}</h4>
      <div className="text-sm text-fg">{children}</div>
      {note ? <p className="mt-1 text-xs text-fg-muted">{note}</p> : null}
    </div>
  );
}

/** Ficha preenchida do Ordem 2 (ilustração do Codexveil), para ver antes de preencher a sua. */
export function Ordem2Example() {
  return (
    <details className="rounded-lg border border-line bg-raised/40 p-3">
      <summary className="cursor-pointer text-sm font-medium">{ORDEM2_EXAMPLE.title}</summary>
      <p className="mt-2 text-sm text-fg-muted">{ORDEM2_EXAMPLE.notice}</p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Part title="Quem é" note={notes.profile}>
          <strong>{ORDEM2_EXAMPLE.name}</strong>, {ordem2ProfileLabels[sheet.profile!]},{' '}
          {sheet.vocation}, nível {sheet.level}
        </Part>
        <Part title="PV e PD" note={notes.vitals}>
          PV {sheet.maxHitPoints} · PD {sheet.maxDetermination}
        </Part>
        <Part title="Atributos e perícias" note={notes.dice}>
          <p>
            {ORDEM2_ATTRIBUTES.map(
              (key) => `${ordem2AttributeLabels[key]} d${sheet.attributes[key]}`,
            ).join(' · ')}
          </p>
          <p>
            {Object.entries(sheet.skills)
              .filter(([, skill]) => skill.die > 4)
              .map(([key, skill]) => `${ordem2SkillLabel(key, sheet.setting)} d${skill.die}`)
              .join(' · ')}
            . As outras ficam em d4.
          </p>
        </Part>
        <Part title="Equipamento" note={notes.damage}>
          <ul>
            {sheet.equipment.map((item) => (
              <li key={item.name}>
                {item.name} ({ordem2EquipmentKindLabels[item.kind]})
                {item.damage ? `, dano ${item.damage}` : ''}
              </li>
            ))}
          </ul>
        </Part>
        <Part title="Habilidades">
          {sheet.abilities.map((ability) => (
            <p key={ability.name}>
              <strong>{ability.name}</strong> ({ability.source}): {ability.text}
            </p>
          ))}
        </Part>
        <Part title="Relações e história" note={notes.relation}>
          {sheet.relations.map((relation) => (
            <p key={relation.name}>
              <strong>{relation.name}</strong> ({ordem2RelationGradeLabels[relation.grade]}):{' '}
              {relation.description}
            </p>
          ))}
          <p>{sheet.identity.history}</p>
        </Part>
      </div>
    </details>
  );
}
