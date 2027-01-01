import {
  CP_NET_ACTIONS,
  CP_PROGRAM_DOWN,
  CP_PROGRAM_TERMS,
  CP_SKILL_GROUPS,
  cpNetActionHelp,
  cpSkillGroupLabels,
  cpSkillHelp,
  cpStatLabels,
  skillRollParts,
  currentDeck,
  deckLoad,
  deckOverflow,
  findCpSkill,
  interfaceBonus,
  interfaceEvolution,
  listSkills,
  ownedDecks,
  programInfo,
  signed,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { CheckRow } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { useConfirm } from '@/components/ui/dialog';
import { PickerField } from '@/components/ui/picker';
import { AppText, Badge } from '@/components/ui/primitives';
import { Notice } from '@/components/ui/states';
import { fonts, minTouchTarget, spacing } from '@/lib/theme';
import { CheckResult, SituationSummary, useCheck, type SituationProps } from './play-tab';
import { Box, NeonCard, Row, Stat, Stepper, neon } from './ui';

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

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

export function NetTab(props: SituationProps & { selectDeck: (key: string) => void }) {
  const { api } = props;
  const { sheet, derived, canPlay, busy } = api;
  const { last, test, extraFor } = useCheck(props);
  const confirm = useConfirm();
  const locked = !canPlay || busy;
  const net = sheet.netrunning;
  const setPrograms = (change: (programs: typeof net.programs) => typeof net.programs) =>
    void api.update((current) => ({
      ...current,
      netrunning: { ...current.netrunning, programs: change(current.netrunning.programs) },
    }));
  const setProgram = (index: number, values: Partial<(typeof net.programs)[number]>) =>
    setPrograms((programs) =>
      programs.map((item, position) => (position === index ? { ...item, ...values } : item)),
    );
  const remove = async (index: number, name: string) => {
    const ok = await confirm({
      title: `Remover ${name}?`,
      message: 'O programa sai da ficha e libera o slot. Para ter outro, é preciso comprar.',
      confirmLabel: 'Remover',
      tone: 'danger',
    });
    if (ok) setPrograms((programs) => programs.filter((_, position) => position !== index));
  };
  const { used, installed } = deckLoad(sheet);
  const deck = currentDeck(sheet);
  const decks = ownedDecks(sheet);
  const overflow = deckOverflow(sheet);
  const evolution = interfaceEvolution(sheet);
  const rank = evolution.rank;
  return (
    <>
      <SituationSummary api={api} situation={props.situation} />
      <NeonCard
        title="Interface"
        description="Interface é a sua habilidade de invadir sistemas. Cada botão rola Interface + 1d10."
      >
        <Row>
          <Stat label="Interface" value={rank} />
          <Stat label="Ações NET" value={derived.netActions} />
          <Stat label="Slots do deck" value={`${used} de ${net.deckSlots}`} />
        </Row>
        <AppText variant="small">
          Ação NET é o que você gasta para agir dentro da rede. No turno, use todas elas ou 1 Ação
          comum.
        </AppText>
        {!rank ? <Notice message="Só quem tem o papel Netrunner usa a Interface." /> : null}
        {last ? <CheckResult check={last.check} parts={last.parts} secret={last.secret} /> : null}
        {CP_NET_ACTIONS.map((action) => {
          const help = cpNetActionHelp[action];
          const total = signed(interfaceBonus(sheet, action) + extraFor());
          return (
            <Box key={action}>
              <Row>
                <Button
                  compact
                  variant="secondary"
                  label={`${action} ${total}`}
                  accessibilityLabel={`Rolar ${action}, ${help.term}, ${total}`}
                  disabled={locked || !derived.netActions}
                  onPress={() => test(`NET: ${action}`, interfaceBonus(sheet, action))}
                />
                <AppText style={{ fontFamily: fonts.sansSemiBold }}>{capital(help.term)}</AppText>
              </Row>
              <AppText>{help.text}</AppText>
              <AppText variant="small">{help.cost}</AppText>
            </Box>
          );
        })}
      </NeonCard>
      <NeonCard title="Como a Interface evolui" description={evolution.next}>
        <Row>
          {evolution.steps.map((step) => (
            <Stat
              key={step.ranks}
              label={`Posto ${step.ranks}${step.current ? ' (você)' : ''}`}
              value={`${step.actions} Ações NET`}
            />
          ))}
        </Row>
        <AppText variant="small">{evolution.lines.map((line) => `• ${line}`).join('\n')}</AppText>
        <Button
          compact
          variant="ghost"
          label="Subir de posto"
          onPress={() => api.goTo('evolucao')}
        />
      </NeonCard>
      <NeonCard
        title="Cyberdeck"
        description="O computador que roda os seus programas. Os slots dizem quantos cabem e vêm do modelo do deck."
      >
        {deck ? (
          <Stat label={deck.name} value={`${used} de ${deck.slots} slots usados`} />
        ) : (
          <AppText variant="muted">
            {decks.length
              ? 'Nenhum deck em uso. Escolha um dos seus.'
              : 'Você ainda não tem um cyberdeck. Compre um na aba Equipamento, no Mercado noturno.'}
          </AppText>
        )}
        {decks.length > (deck ? 1 : 0) && canPlay ? (
          <>
            <PickerField
              label="Deck em uso"
              value={deck?.key ?? ''}
              options={decks.map((item) => ({
                value: item.key,
                label: `${item.name}: ${item.slots} slots`,
              }))}
              onChange={props.selectDeck}
            />
            <AppText variant="small">
              Os programas entram na ordem da lista. Os que não couberem ficam em reserva.
            </AppText>
          </>
        ) : null}
        <Button
          compact
          variant="ghost"
          label="Comprar deck ou programa"
          onPress={() => api.goTo('equipamento')}
        />
        {overflow ? <Notice tone="warning" message={overflow} /> : null}
        <AppText variant="eyebrow">Programas</AppText>
        <AppText variant="small">{CP_PROGRAM_TERMS.map((term) => `• ${term}`).join('\n')}</AppText>
        {net.programs.length ? null : (
          <AppText variant="muted">
            Nenhum programa. Os comprados no Mercado noturno entram aqui sozinhos.
          </AppText>
        )}
        {net.programs.map((program, index) => {
          const info = programInfo(program);
          const attack = info.kind === 'ataque';
          const down = program.maxRez > 0 && program.rez <= 0;
          const on = program.active && !down;
          const same = net.programs.filter((item) => item.key === program.key);
          const copy =
            program.key && same.length > 1
              ? net.programs.slice(0, index + 1).filter((item) => item.key === program.key).length
              : 0;
          if (!installed[index]) {
            return (
              <Box key={index}>
                <Row>
                  <AppText style={{ fontFamily: fonts.sansSemiBold }}>{program.name}</AppText>
                  <Badge label="Em reserva" />
                  {copy ? <Badge label={`Cópia ${copy} de ${same.length}`} /> : null}
                </Row>
                <AppText variant="small">
                  {program.slots} {program.slots === 1 ? 'slot' : 'slots'}. Continua na ficha. Volta
                  a funcionar quando houver espaço no deck.
                </AppText>
                <Button
                  compact
                  variant="ghost"
                  label="Remover da ficha"
                  accessibilityLabel={`Remover ${program.name} da ficha`}
                  disabled={locked}
                  onPress={() => void remove(index, program.name)}
                />
              </Box>
            );
          }
          return (
            <Box key={index}>
              <Row>
                <AppText style={{ fontFamily: fonts.sansSemiBold }}>{program.name}</AppText>
                <Badge label={info.label} />
                {copy ? <Badge label={`Cópia ${copy} de ${same.length}`} /> : null}
                {attack ? null : (
                  <Badge label={on ? 'Ligado' : 'Desligado'} tone={on ? 'success' : 'neutral'} />
                )}
              </Row>
              <AppText variant="small">
                ATK {program.atk} · DEF {program.def}
                {program.maxRez ? ` · REZ ${program.rez} de ${program.maxRez}` : ''} ·{' '}
                {program.slots} {program.slots === 1 ? 'slot' : 'slots'}
              </AppText>
              {info.text ? <AppText>{info.text}</AppText> : null}
              <AppText variant="small">{down ? CP_PROGRAM_DOWN : info.activate}</AppText>
              {program.maxRez ? (
                <Stepper
                  label="REZ atual (vida)"
                  value={program.rez}
                  max={program.maxRez}
                  disabled={locked}
                  onChange={(rez) =>
                    setProgram(index, { rez, active: rez > 0 ? program.active : false })
                  }
                />
              ) : null}
              <Row>
                {attack ? null : (
                  <Button
                    compact
                    variant={on ? 'primary' : 'secondary'}
                    label={
                      down
                        ? 'Reativar (2 Ações NET)'
                        : `${on ? 'Desativar' : 'Ativar'} (1 Ação NET)`
                    }
                    accessibilityLabel={`${down ? 'Reativar' : on ? 'Desativar' : 'Ativar'} ${program.name}`}
                    disabled={locked}
                    onPress={() =>
                      setProgram(
                        index,
                        down ? { rez: program.maxRez, active: true } : { active: !program.active },
                      )
                    }
                  />
                )}
                {attack || program.atk > 0 ? (
                  <Button
                    compact
                    variant="secondary"
                    label={
                      attack
                        ? `Ativar e atacar ${signed(rank + program.atk + extraFor())} (1 Ação NET)`
                        : 'Atacar'
                    }
                    accessibilityLabel={`${attack ? 'Ativar e atacar' : 'Atacar'} com ${program.name}`}
                    disabled={locked || !rank || (!attack && !on)}
                    onPress={() => {
                      // Programa de ataque desliga sozinho depois de usado.
                      if (attack && program.active) setProgram(index, { active: false });
                      test(`Programa: ${program.name}`, rank + program.atk);
                    }}
                  />
                ) : null}
                <Button
                  compact
                  variant="ghost"
                  label="Remover"
                  accessibilityLabel={`Remover ${program.name}`}
                  disabled={locked}
                  onPress={() => void remove(index, program.name)}
                />
              </Row>
            </Box>
          );
        })}
      </NeonCard>
    </>
  );
}
