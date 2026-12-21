import {
  CP_NET_ACTIONS,
  CP_SKILL_GROUPS,
  cpSkillGroupLabels,
  cpSkillHelp,
  cpStatLabels,
  skillRollParts,
  deckSlotsUsed,
  findCpSkill,
  interfaceBonus,
  listSkills,
  roleRank,
  signed,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { CheckRow } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/primitives';
import { Notice } from '@/components/ui/states';
import { fonts, minTouchTarget, spacing } from '@/lib/theme';
import { CheckResult, SituationSummary, useCheck, type SituationProps } from './play-tab';
import { Box, NeonCard, Row, SavedField, SavedNumberField, Stat, Stepper, neon } from './ui';

export function SkillsTab(props: SituationProps) {
  const { api } = props;
  const { last, test, extraFor } = useCheck(props);
  const [learnedOnly, setLearnedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const plain = (text: string) =>
    text
      .toLocaleLowerCase('pt-BR')
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '');
  const query = plain(search.trim());
  const skills = listSkills(api.sheet).filter(
    (item) =>
      (!learnedOnly || item.level > 0) &&
      (!query ||
        plain(item.label).includes(query) ||
        plain(cpSkillHelp[item.key] ?? '').includes(query)),
  );
  const disabled = !api.canPlay || api.busy;
  return (
    <>
      <SituationSummary api={api} situation={props.situation} />
      {last ? (
        <NeonCard>
          <CheckResult check={last.check} parts={last.parts} secret={last.secret} />
        </NeonCard>
      ) : null}
      <NeonCard
        title="Perícias"
        description="Tocar numa perícia rola o dado na hora (1d10 + o total), contra a DV acima. Sem treino, o teste usa só o STAT. Para subir uma perícia, use a aba Evolução."
      >
        <Field
          label="Buscar perícia"
          value={search}
          placeholder="Ex.: furtividade, carro, convencer"
          onChangeText={setSearch}
        />
        <CheckRow label="Só as treinadas" checked={learnedOnly} onChange={setLearnedOnly} />
        <Button
          compact
          variant="ghost"
          label="Melhorar perícias"
          onPress={() => api.goTo('evolucao')}
        />
        {!skills.length ? <AppText variant="small">Nenhuma perícia com esse nome.</AppText> : null}
        {CP_SKILL_GROUPS.map((group) => {
          const items = skills.filter((item) => findCpSkill(item.key)?.group === group);
          if (!items.length) return null;
          return (
            <View key={group} style={{ gap: spacing[1] }}>
              <AppText variant="eyebrow">{cpSkillGroupLabels[group]}</AppText>
              {items.map((item) => (
                <Pressable
                  key={`${item.key}:${item.specialty}`}
                  disabled={disabled}
                  onPress={() => test(item.label, item.total, skillRollParts(item), item.key)}
                  accessibilityRole="button"
                  accessibilityLabel={`Rolar ${item.label}, ${signed(item.total + extraFor(item.key))}`}
                  style={({ pressed }) => ({
                    minHeight: minTouchTarget,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing[3],
                    paddingHorizontal: spacing[3],
                    paddingVertical: spacing[2],
                    borderWidth: 1,
                    borderColor: pressed ? neon.cyan : neon.line,
                    borderRadius: 8,
                    backgroundColor: neon.sunken,
                  })}
                >
                  <View style={{ flex: 1 }}>
                    <AppText style={{ fontSize: 15 }}>{item.label}</AppText>
                    {cpSkillHelp[item.key] ? (
                      <AppText variant="small" numberOfLines={1}>
                        {cpSkillHelp[item.key]}
                      </AppText>
                    ) : null}
                    <AppText variant="small">
                      {[
                        `${cpStatLabels[item.stat].name} ${api.derived.stats[item.stat]} + perícia ${item.level}`,
                        ...item.bonuses.map((bonus) => `${bonus.source} ${signed(bonus.value)}`),
                      ].join(' · ')}
                    </AppText>
                  </View>
                  <AppText style={{ color: neon.cyan, fontFamily: fonts.sansSemiBold }}>
                    {signed(item.total + extraFor(item.key))}
                  </AppText>
                </Pressable>
              ))}
            </View>
          );
        })}
      </NeonCard>
    </>
  );
}

export function NetTab(props: SituationProps) {
  const { api } = props;
  const { sheet, derived, canPlay, busy } = api;
  const { last, test, extraFor } = useCheck(props);
  const locked = !canPlay || busy;
  const net = sheet.netrunning;
  const setNet = (values: Partial<typeof net>) =>
    void api.update((current) => ({
      ...current,
      netrunning: { ...current.netrunning, ...values },
    }));
  const setProgram = (index: number, values: Partial<(typeof net.programs)[number]>) =>
    setNet({
      programs: net.programs.map((item, position) =>
        position === index ? { ...item, ...values } : item,
      ),
    });
  const used = deckSlotsUsed(sheet);
  return (
    <>
      <SituationSummary api={api} situation={props.situation} />
      <NeonCard
        title="Interface"
        description="Interface + 1d10 contra a DV da arquitetura ou a defesa do programa."
      >
        <Row>
          <Stat label="Interface" value={roleRank(sheet, 'netrunner')} />
          <Stat label="Ações NET" value={derived.netActions} />
          <Stat label="Slots do deck" value={`${used}/${net.deckSlots}`} />
        </Row>
        {last ? <CheckResult check={last.check} parts={last.parts} secret={last.secret} /> : null}
        <Row>
          {CP_NET_ACTIONS.map((action) => (
            <Button
              key={action}
              compact
              variant="secondary"
              label={`${action} ${signed(interfaceBonus(sheet, action) + extraFor())}`}
              disabled={locked || !derived.netActions}
              onPress={() => test(`NET: ${action}`, interfaceBonus(sheet, action))}
            />
          ))}
        </Row>
        {used > net.deckSlots ? (
          <Notice tone="warning" message="Os programas passam dos slots do deck." />
        ) : null}
      </NeonCard>
      <NeonCard title="Cyberdeck" description="Programas comprados entram aqui sozinhos.">
        <SavedField
          label="Deck"
          value={net.deckName}
          max={120}
          disabled={!canPlay}
          onSave={(deckName) => setNet({ deckName })}
        />
        <SavedNumberField
          label="Slots"
          value={net.deckSlots}
          max={20}
          disabled={!canPlay}
          onSave={(deckSlots) => setNet({ deckSlots })}
        />
        {net.programs.map((program, index) => (
          <Box key={index}>
            <AppText style={{ fontFamily: fonts.sansSemiBold }}>{program.name}</AppText>
            <AppText variant="small">
              {program.class || 'Programa'} · ATK {program.atk} · DEF {program.def} · REZ{' '}
              {program.rez}/{program.maxRez}
            </AppText>
            {program.text ? <AppText variant="muted">{program.text}</AppText> : null}
            {program.maxRez ? (
              <Stepper
                label="REZ atual"
                value={program.rez}
                max={program.maxRez}
                disabled={locked}
                onChange={(rez) =>
                  setProgram(index, { rez, active: rez > 0 ? program.active : false })
                }
              />
            ) : null}
            <Row>
              <Button
                compact
                variant={program.active ? 'primary' : 'secondary'}
                label={program.active ? 'Ativado' : 'Ativar'}
                accessibilityLabel={`${program.active ? 'Desativar' : 'Ativar'} ${program.name}`}
                disabled={locked}
                onPress={() => setProgram(index, { active: !program.active })}
              />
              {program.atk > 0 ? (
                <Button
                  compact
                  variant="ghost"
                  label="Atacar"
                  accessibilityLabel={`Atacar com ${program.name}`}
                  disabled={locked || !program.active}
                  onPress={() =>
                    test(`Programa: ${program.name}`, roleRank(sheet, 'netrunner') + program.atk)
                  }
                />
              ) : null}
              <Button
                compact
                variant="ghost"
                label="Remover"
                accessibilityLabel={`Remover ${program.name}`}
                disabled={locked}
                onPress={() =>
                  setNet({ programs: net.programs.filter((_, position) => position !== index) })
                }
              />
            </Row>
          </Box>
        ))}
      </NeonCard>
    </>
  );
}
