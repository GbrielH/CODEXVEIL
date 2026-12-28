import {
  CP_CHROME_EFFECTS,
  chromeCoversHead,
  chromeLook,
  chromeOptionsIn,
  chromeSeal,
  chromeState,
  chromeSummary,
  cpCyberwareGroupHelp,
  cpEffectKindLabels,
  findCpSkill,
  fixCpItemText,
  isMedical,
  isSideMissing,
  isWeaponBay,
  pieceSideLabel,
  removalNote,
  removeCyberware,
  setBayWeapon,
  setCyberwareSide,
  slotsOf,
  slotsUsed,
  toggleSandevistan,
  weaponsForBay,
  withPieceSide,
  type CpCyberware,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { PickerField } from '@/components/ui/picker';
import { AppText, Badge } from '@/components/ui/primitives';
import { fonts, spacing } from '@/lib/theme';
import { PieceImage } from './chrome-image';
import { Row, neon, type CpMobileApi } from './ui';

export interface ChromePieceProps {
  api: CpMobileApi;
  piece: CpCyberware;
  /** Região, quando a lista mostra o corpo inteiro. */
  where?: string | undefined;
  onPhoto: (piece: CpCyberware, mode: 'add' | 'remove') => void;
  /** Abre as opções que cabem num espaço desta peça. */
  onPickSlot: (piece: CpCyberware) => void;
}

const divider = { borderTopWidth: 1, borderTopColor: neon.line } as const;

/**
 * Uma peça instalada, igual ao site: o que é, o que muda na ficha e, se tiver espaços, os espaços.
 * As opções aparecem só aqui dentro, porque fazem parte da peça.
 */
export function ChromePiece(props: ChromePieceProps) {
  const { api, piece, where, onPhoto, onPickSlot } = props;
  const { sheet, canPlay, busy, showHumanity } = api;
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [slotsOpen, setSlotsOpen] = useState(false);
  const locked = !canPlay || busy;
  const state = chromeState(sheet, piece);
  const medical = isMedical(piece);
  const effect = medical ? undefined : CP_CHROME_EFFECTS[piece.key];
  const seal = chromeSeal(piece, showHumanity);
  const slots = slotsOf(sheet, piece);
  const used = slotsUsed(sheet, piece.id);
  const options = chromeOptionsIn(sheet, piece.id);
  const extras = options.filter(({ uses }) => uses === 0);
  const side = pieceSideLabel(sheet, piece);
  const remove = async () => {
    const yes = await confirm({
      title: `Remover ${piece.name}?`,
      message: `${removalNote(piece, api.book).text} O que estiver instalado nele sai junto. O que o cromo levou da sua mente não volta sozinho: só com terapia.`,
      confirmLabel: 'Remover',
      tone: 'danger',
    });
    if (!yes) return;
    const done = await api.update((current) => removeCyberware(current, piece.id));
    if (done && chromeLook(piece)) onPhoto(withPieceSide(sheet, piece), 'remove');
  };
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: open || slotsOpen ? neon.cyan : neon.line,
        borderRadius: 8,
        backgroundColor: neon.sunken,
      }}
    >
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${piece.name}. ${effect?.text ?? chromeSummary(piece)}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3], padding: spacing[2] }}
      >
        <PieceImage sheet={sheet} piece={piece} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText style={{ fontFamily: fonts.sansSemiBold }}>
            {piece.name}
            {side ? ` (${side})` : ''}
          </AppText>
          <AppText variant="small" numberOfLines={2}>
            {effect?.text ?? chromeSummary(piece)}
          </AppText>
          {state ? <AppText variant="small">{state}</AppText> : null}
          <Row>
            {where ? <Badge label={where} /> : null}
            {medical ? <Badge label="Classe médica" tone="success" /> : null}
            {piece.active ? <Badge label="Ligado" tone="success" /> : null}
          </Row>
        </View>
      </Pressable>
      {open ? (
        <View style={{ gap: spacing[2], padding: spacing[3], ...divider }}>
          <Row>
            <Badge label={seal.text} tone={seal.tone} />
            {effect ? <Badge label={cpEffectKindLabels[effect.kind]} /> : null}
            {piece.skill ? <Badge label={findCpSkill(piece.skill)?.label ?? piece.skill} /> : null}
            {chromeCoversHead(piece) ? <Badge label="Protege o corpo e a cabeça" /> : null}
          </Row>
          {effect ? (
            <AppText style={{ fontFamily: fonts.sansSemiBold }}>{effect.text}</AppText>
          ) : null}
          {isSideMissing(sheet, piece) ? (
            <>
              <AppText variant="small">
                De que lado do corpo está? A ficha ainda não sabe; anote para o mapa, o prompt da
                foto e a loja acertarem.
              </AppText>
              <Row>
                {(['direito', 'esquerdo'] as const).map((value) => (
                  <Button
                    key={value}
                    compact
                    variant="secondary"
                    label={`Lado ${value}`}
                    disabled={locked}
                    onPress={() =>
                      void api.update((current) => setCyberwareSide(current, piece.id, value))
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
                onPress={() => onPhoto(withPieceSide(sheet, piece), 'add')}
              />
            ) : null}
            {piece.key === 'sandevistan' ? (
              <Button
                compact
                variant="secondary"
                label={piece.active ? 'Desligar' : 'Ativar (+3 Iniciativa)'}
                disabled={locked}
                onPress={() => void api.update(toggleSandevistan)}
              />
            ) : null}
            <Button
              compact
              variant="ghost"
              label="Remover"
              accessibilityLabel={`Remover ${piece.name}`}
              disabled={locked}
              onPress={() => void remove()}
            />
          </Row>
        </View>
      ) : null}
      {isWeaponBay(piece.key) ? <WeaponBay api={api} piece={piece} /> : null}
      {slots ? (
        <View style={{ padding: spacing[2], gap: spacing[2], ...divider }}>
          <Pressable
            onPress={() => setSlotsOpen(!slotsOpen)}
            accessibilityRole="button"
            accessibilityState={{ expanded: slotsOpen }}
            accessibilityLabel={`Slots de ${piece.name}: ${used} de ${slots} em uso`}
            style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}
          >
            <AppText style={{ fontFamily: fonts.sansSemiBold, color: '#FCEE0A' }}>
              Slots {used}/{slots}
            </AppText>
            <AppText variant="small" style={{ flex: 1 }}>
              {slotsOpen
                ? 'Fechar'
                : used < slots
                  ? 'Toque para ver os espaços e instalar opções nesta peça'
                  : 'Cheio: toque para ver o que está instalado'}
            </AppText>
          </Pressable>
          {slotsOpen ? (
            <View
              style={{
                gap: spacing[2],
                paddingLeft: spacing[2],
                borderLeftWidth: 2,
                borderLeftColor: neon.line,
              }}
            >
              {options
                .filter(({ uses }) => uses > 0)
                .map((option) => (
                  <ChromePiece key={option.id} {...props} piece={option} where={undefined} />
                ))}
              {Array.from({ length: Math.max(0, slots - used) }, (_, index) => (
                <Pressable
                  key={`vazio-${index}`}
                  disabled={locked || !api.book.cyberware.length}
                  onPress={() => onPickSlot(piece)}
                  accessibilityRole="button"
                  style={({ pressed }) => ({
                    minHeight: 44,
                    justifyContent: 'center',
                    paddingHorizontal: spacing[3],
                    borderWidth: 1,
                    borderStyle: 'dashed',
                    borderColor: neon.line,
                    borderRadius: 8,
                    opacity: locked ? 0.6 : pressed ? 0.8 : 1,
                  })}
                >
                  <AppText variant="muted">
                    + Espaço vazio: escolher uma opção que cabe aqui
                  </AppText>
                </Pressable>
              ))}
              {extras.length ? (
                <AppText variant="small">Também nesta peça, sem ocupar espaço</AppText>
              ) : null}
              {extras.map((option) => (
                <ChromePiece key={option.id} {...props} piece={option} where={undefined} />
              ))}
            </View>
          ) : null}
        </View>
      ) : options.length ? (
        <View style={{ gap: spacing[2], padding: spacing[2], ...divider }}>
          {options.map((option) => (
            <ChromePiece key={option.id} {...props} piece={option} where={undefined} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Qual arma da ficha está guardada dentro do braço (Arma à Distância ou Branca Embutida). */
function WeaponBay({ api, piece }: { api: CpMobileApi; piece: CpCyberware }) {
  const choices = weaponsForBay(api.sheet, piece);
  const stored = choices.find(({ weapon }) => weapon.host === piece.id);
  return (
    <View style={{ gap: spacing[2], padding: spacing[3], ...divider }}>
      {choices.length && api.canPlay && !api.busy ? (
        <PickerField
          label="Arma guardada nesta peça"
          value={stored ? String(stored.index) : ''}
          options={[
            { value: '', label: 'Nenhuma' },
            ...choices.map(({ index, weapon }) => ({
              value: String(index),
              label: `${weapon.name} (${weapon.damage})`,
            })),
          ]}
          onChange={(value) =>
            void api.update((current) =>
              setBayWeapon(current, piece.id, value === '' ? null : Number(value)),
            )
          }
        />
      ) : (
        <AppText variant="small">Arma guardada: {stored?.weapon.name ?? 'nenhuma'}</AppText>
      )}
      <AppText variant="small">
        {choices.length
          ? 'Continua nos Ataques com o próprio dano e munição; aqui você só diz qual está escondida no braço.'
          : piece.key === 'arma-branca-embutida'
            ? 'Compre uma arma branca na aba Equipamento e escolha aqui.'
            : 'Compre uma arma de fogo de uma mão na aba Equipamento e escolha aqui.'}
      </AppText>
    </View>
  );
}
