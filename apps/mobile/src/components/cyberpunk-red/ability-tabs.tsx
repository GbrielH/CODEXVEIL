import {
  CP_BODY_SLOTS,
  CP_BODY_SLOT_GROUPS,
  CP_CYBERWARE_GROUPS,
  CP_NET_ACTIONS,
  CP_SKILL_GROUPS,
  cpCyberwareGroupLabels,
  cpSkillGroupLabels,
  cpStatLabels,
  cyberwareIssues,
  deckSlotsUsed,
  findCpSkill,
  interfaceBonus,
  listSkills,
  removeCyberware,
  roleRank,
  rollCheck,
  rollTherapy,
  signed,
  type CpCheck,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { CheckRow } from '@/components/ui/controls';
import { useConfirm } from '@/components/ui/dialog';
import { AppText, Badge } from '@/components/ui/primitives';
import { Notice } from '@/components/ui/states';
import { fonts, minTouchTarget, spacing } from '@/lib/theme';
import { CheckResult, SituationCard, penaltyOf, type SituationProps } from './play-tab';
import {
  Box,
  NeonCard,
  Row,
  SavedField,
  SavedNumberField,
  Stat,
  Stepper,
  neon,
  type CpMobileApi,
} from './ui';

/** Rola um teste com a situação atual, gasta a Sorte e devolve o resultado. */
function useCheck({ api, situation, onSituation }: SituationProps) {
  const [last, setLast] = useState<CpCheck | null>(null);
  const luck = Math.min(situation.luck, api.luck?.current ?? 0);
  const extra = situation.modifier + luck - penaltyOf(api, situation);
  const test = (label: string, base: number) =>
    void api.run(async () => {
      const check = await rollCheck(api.roll, {
        label,
        bonus: base + extra,
        target: situation.dv || null,
      });
      if (!check) return;
      setLast(check);
      if (luck) await api.adjust('sorte', 'spend', luck);
      onSituation({ ...situation, luck: 0 });
    });
  return { last, test, extra };
}

export function SkillsTab(props: SituationProps) {
  const { api } = props;
  const { last, test, extra } = useCheck(props);
  const [learnedOnly, setLearnedOnly] = useState(false);
  const skills = listSkills(api.sheet).filter((item) => !learnedOnly || item.level > 0);
  const disabled = !api.canPlay || api.busy;
  return (
    <>
      <SituationCard {...props} />
      {last ? (
        <NeonCard>
          <CheckResult check={last} />
        </NeonCard>
      ) : null}
      <NeonCard title="Perícias" description="Toque para rolar. Sem treino, o teste usa só o STAT.">
        <CheckRow label="Só as treinadas" checked={learnedOnly} onChange={setLearnedOnly} />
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
                  onPress={() => test(item.label, item.total)}
                  accessibilityRole="button"
                  accessibilityLabel={`Rolar ${item.label}, ${signed(item.total + extra)}`}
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
                    <AppText variant="small">
                      {[
                        `${cpStatLabels[item.stat].short} + ${item.level}`,
                        ...item.bonuses.map((bonus) => `${bonus.source} ${signed(bonus.value)}`),
                      ].join(' · ')}
                    </AppText>
                  </View>
                  <AppText style={{ color: neon.cyan, fontFamily: fonts.sansSemiBold }}>
                    {signed(item.total + extra)}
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

export function ChromeTab({ api }: { api: CpMobileApi }) {
  const confirm = useConfirm();
  const { sheet, derived, canPlay, busy } = api;
  const [amount, setAmount] = useState(1);
  const locked = !canPlay || busy;
  const full = derived.humanity >= derived.humanityMax;
  const issues = cyberwareIssues(sheet);
  const setHumanity = (value: number) =>
    void api.update((current) => ({
      ...current,
      humanity: { ...current.humanity, current: value },
    }));
  return (
    <>
      <NeonCard
        title={`Humanidade ${derived.humanity} de ${derived.humanityMax}`}
        description="Cada 10 pontos valem 1 de EMP. Peças com perda reduzem o máximo em 2 (Borgware, 4)."
      >
        <Row>
          <Badge
            label={`EMP ${derived.stats.emp} de ${sheet.stats.emp}`}
            tone={derived.cyberpsycho ? 'danger' : 'parchment'}
          />
        </Row>
        <Stepper
          label="Quantidade"
          value={amount}
          min={1}
          max={100}
          disabled={!canPlay}
          onChange={setAmount}
        />
        <Row>
          <Button
            compact
            variant="secondary"
            label="Perder"
            disabled={locked}
            onPress={() => setHumanity(Math.max(-200, derived.humanity - amount))}
          />
          <Button
            compact
            variant="ghost"
            label="Recuperar"
            disabled={locked || full}
            onPress={() => setHumanity(Math.min(derived.humanityMax, derived.humanity + amount))}
          />
        </Row>
        <Row>
          {(['padrao', 'extrema'] as const).map((kind) => (
            <Button
              key={kind}
              compact
              variant="ghost"
              label={`Terapia ${kind === 'extrema' ? 'extrema (4d6)' : 'padrão (2d6)'}`}
              disabled={locked || full}
              onPress={() =>
                void api.run(async () => {
                  const next = await rollTherapy(api.roll, sheet, kind);
                  if (next) await api.update(() => next);
                })
              }
            />
          ))}
        </Row>
      </NeonCard>
      {issues.length ? (
        <Notice
          tone="warning"
          title="Instalação incompleta"
          message={issues.map((issue) => `• ${issue}`).join('\n')}
        />
      ) : null}
      <NeonCard
        title="Cyberware instalado"
        description="Compre e instale na aba Equipamento: a perda de Humanidade é rolada na hora."
      >
        {sheet.cyberware.length === 0 ? (
          <AppText variant="muted">Nenhuma peça instalada.</AppText>
        ) : null}
        {CP_CYBERWARE_GROUPS.map((group) => {
          const pieces = sheet.cyberware.filter((piece) => piece.group === group);
          if (!pieces.length) return null;
          return (
            <View key={group} style={{ gap: spacing[2] }}>
              <AppText variant="eyebrow">
                {cpCyberwareGroupLabels[group]}
                {CP_BODY_SLOT_GROUPS.includes(group)
                  ? ` · ${pieces.length}/${CP_BODY_SLOTS} slots`
                  : ''}
              </AppText>
              {pieces.map((piece) => {
                const host = sheet.cyberware.find((item) => item.id === piece.host);
                const used = sheet.cyberware
                  .filter((item) => item.host === piece.id)
                  .reduce((total, item) => total + item.uses, 0);
                return (
                  <Box key={piece.id}>
                    <AppText style={{ fontFamily: fonts.sansSemiBold }}>{piece.name}</AppText>
                    <Row>
                      {piece.gives ? <Badge label={`${used}/${piece.gives} slots`} /> : null}
                      {piece.humanityLost ? (
                        <Badge label={`Humanidade −${piece.humanityLost}`} tone="danger" />
                      ) : null}
                      {host ? <Badge label={`em ${host.name}`} /> : null}
                      {piece.skill ? (
                        <Badge label={findCpSkill(piece.skill)?.label ?? piece.skill} />
                      ) : null}
                      {piece.maxSp ? (
                        <Badge label={`SP ${piece.sp}/${piece.maxSp}`} tone="parchment" />
                      ) : null}
                    </Row>
                    {piece.text ? <AppText variant="muted">{piece.text}</AppText> : null}
                    <Row>
                      {piece.key === 'sandevistan' ? (
                        <Button
                          compact
                          variant="secondary"
                          label={piece.active ? 'Desligar' : 'Ativar (+3 Iniciativa)'}
                          disabled={locked}
                          onPress={() =>
                            void api.update((current) => ({
                              ...current,
                              cyberware: current.cyberware.map((item) =>
                                item.id === piece.id ? { ...item, active: !item.active } : item,
                              ),
                            }))
                          }
                        />
                      ) : null}
                      <Button
                        compact
                        variant="ghost"
                        label="Remover"
                        accessibilityLabel={`Remover ${piece.name}`}
                        disabled={locked}
                        onPress={() =>
                          void (async () => {
                            const yes = await confirm({
                              title: `Remover ${piece.name}?`,
                              message:
                                'O que estiver instalado nele sai junto. A Humanidade perdida só volta com terapia.',
                              confirmLabel: 'Remover',
                              tone: 'danger',
                            });
                            if (yes)
                              await api.update((current) => removeCyberware(current, piece.id));
                          })()
                        }
                      />
                    </Row>
                  </Box>
                );
              })}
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
  const { last, test, extra } = useCheck(props);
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
      <SituationCard {...props} />
      <NeonCard
        title="Interface"
        description="Interface + 1d10 contra a DV da arquitetura ou a defesa do programa."
      >
        <Row>
          <Stat label="Interface" value={roleRank(sheet, 'netrunner')} />
          <Stat label="Ações NET" value={derived.netActions} />
          <Stat label="Slots do deck" value={`${used}/${net.deckSlots}`} />
        </Row>
        {last ? <CheckResult check={last} /> : null}
        <Row>
          {CP_NET_ACTIONS.map((action) => (
            <Button
              key={action}
              compact
              variant="secondary"
              label={`${action} ${signed(interfaceBonus(sheet, action) + extra)}`}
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
