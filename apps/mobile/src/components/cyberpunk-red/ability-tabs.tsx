import {
  CP_BODY_REGIONS,
  CP_CHROME_TERMS,
  CP_NET_ACTIONS,
  CP_THERAPY_HELP,
  CP_SKILL_GROUPS,
  chromeRegion,
  chromeState,
  cpCyberwareGroupHelp,
  cpSkillGroupLabels,
  cpStatLabels,
  cyberwareIssues,
  deckSlotsUsed,
  findCpSkill,
  humanityGmLine,
  humanitySign,
  interfaceBonus,
  listSkills,
  removeCyberware,
  roleRank,
  rollCheck,
  rollTherapy,
  signed,
  type CpBodyRegion,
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
import { BodyMap } from './body-map';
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
      <NeonCard
        title="Perícias"
        description="Tocar numa perícia rola o dado na hora, com a DV e o modificador acima. Sem treino, o teste usa só o STAT."
      >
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
                        `${cpStatLabels[item.stat].name} ${api.derived.stats[item.stat]} + nível ${item.level}`,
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
  const { sheet, derived, canPlay, busy, showHumanity } = api;
  const [amount, setAmount] = useState(1);
  const [region, setRegion] = useState<CpBodyRegion | null>(null);
  const [therapyNote, setTherapyNote] = useState<string | null>(null);
  const locked = !canPlay || busy;
  const full = derived.humanity >= derived.humanityMax;
  const issues = cyberwareIssues(sheet);
  const sign = humanitySign(sheet);
  const counts = Object.fromEntries(
    CP_BODY_REGIONS.map((item) => [
      item.id,
      sheet.cyberware.filter((piece) => chromeRegion(sheet, piece) === item.id).length,
    ]),
  ) as Record<CpBodyRegion, number>;
  const shown = region ?? CP_BODY_REGIONS.find((item) => counts[item.id])?.id ?? null;
  const regionInfo = CP_BODY_REGIONS.find((item) => item.id === shown);
  const pieces = shown
    ? sheet.cyberware.filter((piece) => chromeRegion(sheet, piece) === shown)
    : [];
  const setHumanity = (value: number) =>
    void api.update((current) => ({
      ...current,
      humanity: { ...current.humanity, current: value },
    }));
  const therapy = (kind: 'padrao' | 'extrema') =>
    void api.run(async () => {
      const before = sheet.humanity.current;
      const next = await rollTherapy(showHumanity ? api.roll : api.hiddenRoll, sheet, kind);
      if (!next || !(await api.update(() => next))) return;
      setTherapyNote(
        showHumanity
          ? `Terapia ${kind === 'extrema' ? 'extrema' : 'padrão'}: Humanidade ${before} → ${next.humanity.current}.`
          : next.humanity.current > before
            ? 'Uma semana de terapia depois, o mundo parece um pouco mais perto. Você se reconhece melhor no espelho.'
            : 'A semana de terapia passou, mas você não sente diferença. O que o metal levou não volta sem tirar implantes.',
      );
    });
  return (
    <>
      <NeonCard
        title={showHumanity ? humanityGmLine(sheet) : 'Como você se sente'}
        description={
          showHumanity
            ? 'Vista do mestre: o jogador vê só a frase abaixo, nunca os números.'
            : CP_CHROME_TERMS
        }
      >
        <AppText style={{ color: sign.tone === 'calm' ? undefined : neon.red }}>
          {sign.text}
        </AppText>
        {showHumanity ? (
          <>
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
                onPress={() =>
                  setHumanity(Math.min(derived.humanityMax, derived.humanity + amount))
                }
              />
            </Row>
            <AppText variant="small">
              Perder: quando a cena pedir (trauma, ver algo horrível, drogas, implante novo fora da
              loja). Recuperar: correções do mestre. EMP atual {derived.stats.emp} de{' '}
              {sheet.stats.emp}.
            </AppText>
          </>
        ) : null}
        <AppText variant="small">{CP_THERAPY_HELP}</AppText>
        <Row>
          {(['padrao', 'extrema'] as const).map((kind) => (
            <Button
              key={kind}
              compact
              variant="ghost"
              label={`Terapia ${kind === 'extrema' ? 'extrema (1.000eb, 1 semana)' : 'padrão (500eb, 1 semana)'}`}
              disabled={locked || full}
              onPress={() => therapy(kind)}
            />
          ))}
        </Row>
        {!canPlay ? (
          <AppText variant="small">
            Só o dono da ficha ou o mestre da campanha marcam a terapia.
          </AppText>
        ) : full ? (
          <AppText variant="small">A terapia não tem mais o que devolver agora.</AppText>
        ) : null}
        {therapyNote ? <Notice message={therapyNote} /> : null}
      </NeonCard>
      {issues.length ? (
        <Notice
          tone="warning"
          title="Instalação incompleta"
          message={issues.map((issue) => `• ${issue}`).join('\n')}
        />
      ) : null}
      <NeonCard
        title="Seu cromo"
        description="Toque numa região do corpo para ver o que está instalado ali. Compre e instale na aba Equipamento."
      >
        <BodyMap counts={counts} selected={shown} onSelect={setRegion} />
        {regionInfo ? (
          <View style={{ gap: 2 }}>
            <AppText style={{ fontFamily: fonts.sansSemiBold }}>{regionInfo.label}</AppText>
            <AppText variant="small">{regionInfo.hint}</AppText>
          </View>
        ) : (
          <AppText variant="muted">Nenhum implante ainda. Seu corpo ainda é todo seu.</AppText>
        )}
        {regionInfo && !pieces.length ? (
          <AppText variant="muted">Nada instalado aqui.</AppText>
        ) : null}
        {pieces.map((piece) => (
          <Box key={piece.id}>
            <AppText style={{ fontFamily: fonts.sansSemiBold }}>{piece.name}</AppText>
            <Row>
              {piece.skill ? (
                <Badge label={findCpSkill(piece.skill)?.label ?? piece.skill} />
              ) : null}
              {showHumanity && piece.humanityLost ? (
                <Badge label={`Humanidade −${piece.humanityLost}`} tone="danger" />
              ) : null}
            </Row>
            {chromeState(sheet, piece) ? (
              <AppText variant="small">{chromeState(sheet, piece)}</AppText>
            ) : null}
            <AppText variant="muted">{piece.text || cpCyberwareGroupHelp[piece.group]}</AppText>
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
                        'O que estiver instalado nele sai junto. O que o cromo levou da sua mente não volta sozinho: só com terapia.',
                      confirmLabel: 'Remover',
                      tone: 'danger',
                    });
                    if (yes) await api.update((current) => removeCyberware(current, piece.id));
                  })()
                }
              />
            </Row>
          </Box>
        ))}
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
