import {
  CP_BODY_REGIONS,
  CP_CHROME_TERMS,
  chromeCounts,
  chromeSides,
  chromeCoversHead,
  chromeLook,
  isSideMissing,
  pieceSideLabel,
  setCyberwareSide,
  withPieceSide,
  chromeRegion,
  chromeState,
  chromeSummary,
  cpCyberwareGroupHelp,
  cyberwareIssues,
  findCpSkill,
  fixCpItemText,
  gmAdjustHumanity,
  humanityGmLine,
  removeCyberware,
  removalNote,
  type CpBodyRegion,
  type CpCyberware,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/controls';
import { useConfirm } from '@/components/ui/dialog';
import { AppText, Badge } from '@/components/ui/primitives';
import { Notice } from '@/components/ui/states';
import { fonts, spacing } from '@/lib/theme';
import { BodyMap } from './body-map';
import { ChromePromptCard, PieceImage } from './chrome-image';
import { Field } from '@/components/ui/field';
import { NeonCard, Row, SavedNumberField, Stepper, neon, type CpMobileApi } from './ui';

/**
 * Cromo no app: o mesmo corpo do site, com cada implante no lugar dele. O jogador vê o que
 * instalou, nunca quanto ainda aguenta; os números de Humanidade são só da vista do mestre.
 */
export function CromoTab({ api }: { api: CpMobileApi }) {
  const confirm = useConfirm();
  const { sheet, derived, canPlay, busy, showHumanity } = api;
  const [amount, setAmount] = useState(1);
  const [reason, setReason] = useState('');
  const [region, setRegion] = useState<CpBodyRegion | 'all'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [photo, setPhoto] = useState<{ piece: CpCyberware; mode: 'add' | 'remove' } | null>(null);
  const locked = !canPlay || busy;
  const issues = cyberwareIssues(sheet);
  const counts = chromeCounts(sheet);
  const sides = chromeSides(sheet);
  const total = sheet.cyberware.length;
  const regionInfo = region === 'all' ? null : CP_BODY_REGIONS.find((item) => item.id === region);
  const pieces =
    region === 'all'
      ? sheet.cyberware
      : sheet.cyberware.filter((piece) => chromeRegion(sheet, piece) === region);
  // Todo ajuste do mestre passa pelo registro, com motivo obrigatório, igual ao site.
  const noReason = !reason.trim();
  const adjustHumanity = (change: { current?: number; max?: number }) =>
    void api.run(async () => {
      if (await api.update((current) => gmAdjustHumanity(current, { ...change, reason })))
        setReason('');
    });

  return (
    <>
      {issues.length ? (
        <Notice
          tone="warning"
          title="Instalação incompleta"
          message={issues.map((issue) => `• ${issue}`).join('\n')}
        />
      ) : null}
      {photo ? (
        <ChromePromptCard piece={photo.piece} mode={photo.mode} onClose={() => setPhoto(null)} />
      ) : null}
      <NeonCard
        title={`Seu cromo: ${total} ${total === 1 ? 'peça' : 'peças'}`}
        description={`${CP_CHROME_TERMS} Toque numa região para ver o que está ali. Cada peça conta 1, as opções também; o que vem em par (um em cada olho, uma em cada perna) conta 2. Compre e instale na aba Equipamento.`}
      >
        <BodyMap counts={counts} sides={sides} selected={region} onSelect={setRegion} />
        <ChipRow>
          <Chip
            label={`Tudo (${total})`}
            selected={region === 'all'}
            onPress={() => setRegion('all')}
          />
        </ChipRow>
        {regionInfo ? (
          <View style={{ gap: 2 }}>
            <AppText style={{ fontFamily: fonts.sansSemiBold }}>
              {regionInfo.label} ({counts[regionInfo.id]})
            </AppText>
            <AppText variant="small">{regionInfo.hint}</AppText>
          </View>
        ) : null}
        {!pieces.length ? (
          <AppText variant="muted">
            {total ? 'Nada instalado aqui.' : 'Nenhum implante ainda. Seu corpo ainda é todo seu.'}
          </AppText>
        ) : null}
        {pieces.map((piece) => {
          const state = chromeState(sheet, piece);
          const where = CP_BODY_REGIONS.find((item) => item.id === chromeRegion(sheet, piece));
          const expanded = open === piece.id;
          return (
            <View
              key={piece.id}
              style={{
                borderWidth: 1,
                borderColor: expanded ? neon.cyan : neon.line,
                borderRadius: 8,
                backgroundColor: neon.sunken,
              }}
            >
              <Pressable
                onPress={() => setOpen(expanded ? null : piece.id)}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                accessibilityLabel={`${piece.name}. ${chromeSummary(piece)}`}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing[3],
                  padding: spacing[2],
                }}
              >
                <PieceImage sheet={sheet} piece={piece} />
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText style={{ fontFamily: fonts.sansSemiBold }}>
                    {piece.name}
                    {pieceSideLabel(sheet, piece) ? ` (${pieceSideLabel(sheet, piece)})` : ''}
                  </AppText>
                  <AppText variant="small" numberOfLines={2}>
                    {chromeSummary(piece)}
                  </AppText>
                  {state ? <AppText variant="small">{state}</AppText> : null}
                  <Row>
                    {region === 'all' && where ? <Badge label={where.label} /> : null}
                    {piece.active ? <Badge label="Ligado" tone="success" /> : null}
                  </Row>
                </View>
              </Pressable>
              {expanded ? (
                <View
                  style={{
                    gap: spacing[2],
                    padding: spacing[3],
                    borderTopWidth: 1,
                    borderTopColor: neon.line,
                  }}
                >
                  <Row>
                    {piece.skill ? (
                      <Badge label={findCpSkill(piece.skill)?.label ?? piece.skill} />
                    ) : null}
                    {chromeCoversHead(piece) ? <Badge label="Protege o corpo e a cabeça" /> : null}
                    {showHumanity && piece.humanityLost ? (
                      <Badge label={`Humanidade −${piece.humanityLost}`} tone="danger" />
                    ) : null}
                  </Row>
                  {isSideMissing(sheet, piece) ? (
                    <>
                      <AppText variant="small">
                        De que lado do corpo está? A ficha ainda não sabe; anote para o mapa, o
                        prompt da foto e a loja acertarem.
                      </AppText>
                      <Row>
                        {(['direito', 'esquerdo'] as const).map((side) => (
                          <Button
                            key={side}
                            compact
                            variant="secondary"
                            label={`Lado ${side}`}
                            disabled={locked}
                            onPress={() =>
                              void api.update((current) =>
                                setCyberwareSide(current, piece.id, side),
                              )
                            }
                          />
                        ))}
                      </Row>
                    </>
                  ) : null}
                  <AppText variant="muted">
                    {(piece.text && fixCpItemText(piece.key, piece.text)) ||
                      cpCyberwareGroupHelp[piece.group]}
                  </AppText>
                  <Row>
                    {chromeLook(piece) ? (
                      <Button
                        compact
                        variant="secondary"
                        label="Prompt para a foto"
                        onPress={() =>
                          setPhoto({ piece: withPieceSide(sheet, piece), mode: 'add' })
                        }
                      />
                    ) : null}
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
                            message: `${removalNote(piece, api.book).text} O que estiver instalado nele sai junto. O que o cromo levou da sua mente não volta sozinho: só com terapia.`,
                            confirmLabel: 'Remover',
                            tone: 'danger',
                          });
                          if (!yes) return;
                          const done = await api.update((current) =>
                            removeCyberware(current, piece.id),
                          );
                          if (done && chromeLook(piece))
                            setPhoto({ piece: withPieceSide(sheet, piece), mode: 'remove' });
                        })()
                      }
                    />
                  </Row>
                </View>
              ) : null}
            </View>
          );
        })}
      </NeonCard>
      {showHumanity ? (
        <NeonCard
          title={humanityGmLine(sheet)}
          description="Vista do mestre: o jogador nunca vê estes números, só a frase no topo da ficha."
        >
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
              disabled={locked || noReason}
              onPress={() => adjustHumanity({ current: Math.max(-200, derived.humanity - amount) })}
            />
            <Button
              compact
              variant="ghost"
              label="Recuperar"
              disabled={locked || noReason || derived.humanity >= derived.humanityMax}
              onPress={() =>
                adjustHumanity({
                  current: Math.min(derived.humanityMax, derived.humanity + amount),
                })
              }
            />
          </Row>
          <AppText variant="small">
            Perder: quando a cena pedir (trauma, ver algo horrível, drogas, implante novo fora da
            loja). Recuperar: correções do mestre; a terapia fica na aba Jogo. EMP atual{' '}
            {derived.stats.emp} de {sheet.stats.emp}.
          </AppText>
          <Field
            label="Motivo do ajuste (obrigatório, vai para o registro)"
            value={reason}
            maxLength={200}
            onChangeText={setReason}
            editable={canPlay}
          />
          <SavedNumberField
            label="Atual (valor exato)"
            value={sheet.humanity.current}
            min={-200}
            max={derived.humanityMax}
            disabled={locked || noReason}
            onSave={(value) => adjustHumanity({ current: value })}
          />
          <SavedNumberField
            label="Máxima"
            value={derived.humanityMax}
            max={derived.humanityMax + sheet.humanity.permanentLoss}
            disabled={locked || noReason}
            onSave={(value) => adjustHumanity({ max: value })}
          />
          <AppText variant="small">
            A máxima vem da EMP e do cromo; aqui o mestre baixa (perda permanente) ou devolve o que
            já tinha tirado, até {derived.humanityMax + sheet.humanity.permanentLoss}.
          </AppText>
          {sheet.humanity.log.length ? (
            <View style={{ gap: 2 }}>
              <AppText style={{ fontFamily: fonts.sansSemiBold }}>
                Registro de ajustes ({sheet.humanity.log.length})
              </AppText>
              {sheet.humanity.log.slice(0, 10).map((entry, index) => (
                <AppText key={`${entry.at}-${index}`} variant="small">
                  {new Date(entry.at).toLocaleString('pt-BR', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}{' '}
                  · {entry.text}
                </AppText>
              ))}
            </View>
          ) : null}
        </NeonCard>
      ) : null}
    </>
  );
}
