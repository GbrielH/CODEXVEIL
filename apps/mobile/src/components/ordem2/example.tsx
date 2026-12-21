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
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { AppText, Card } from '@/components/ui/primitives';

const sheet = parseOrdem2Sheet(ORDEM2_EXAMPLE.sheet);
const { notes } = ORDEM2_EXAMPLE;

const parts: { title: string; lines: string[]; note?: string }[] = [
  {
    title: 'Quem é',
    lines: [
      `${ORDEM2_EXAMPLE.name}, ${ordem2ProfileLabels[sheet.profile!]}, ${sheet.vocation}, nível ${sheet.level}`,
    ],
    note: notes.profile,
  },
  {
    title: 'PV e PD',
    lines: [`PV ${sheet.maxHitPoints} · PD ${sheet.maxDetermination}`],
    note: notes.vitals,
  },
  {
    title: 'Atributos e perícias',
    lines: [
      ORDEM2_ATTRIBUTES.map(
        (key) => `${ordem2AttributeLabels[key]} d${sheet.attributes[key]}`,
      ).join(' · '),
      `${Object.entries(sheet.skills)
        .filter(([, skill]) => skill.die > 4)
        .map(([key, skill]) => `${ordem2SkillLabel(key, sheet.setting)} d${skill.die}`)
        .join(' · ')}. As outras ficam em d4.`,
    ],
    note: notes.dice,
  },
  {
    title: 'Equipamento',
    lines: sheet.equipment.map(
      (item) =>
        `${item.name} (${ordem2EquipmentKindLabels[item.kind]})${item.damage ? `, dano ${item.damage}` : ''}`,
    ),
    note: notes.damage,
  },
  {
    title: 'Habilidades',
    lines: sheet.abilities.map((item) => `${item.name} (${item.source}): ${item.text}`),
  },
  {
    title: 'Relações e história',
    lines: [
      ...sheet.relations.map(
        (item) => `${item.name} (${ordem2RelationGradeLabels[item.grade]}): ${item.description}`,
      ),
      sheet.identity.history,
    ],
    note: notes.relation,
  },
];

/** Ficha preenchida do Ordem 2 (ilustração do Codexveil), igual à do site. */
export function Ordem2Example() {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Button
        label={open ? 'Fechar o exemplo' : ORDEM2_EXAMPLE.title}
        variant="secondary"
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <>
          <AppText variant="small">{ORDEM2_EXAMPLE.notice}</AppText>
          {parts.map((part) => (
            <View key={part.title} style={{ gap: 2 }}>
              <AppText variant="heading">{part.title}</AppText>
              {part.lines.map((line) => (
                <AppText key={line}>{line}</AppText>
              ))}
              {part.note ? <AppText variant="small">{part.note}</AppText> : null}
            </View>
          ))}
        </>
      ) : null}
    </Card>
  );
}
