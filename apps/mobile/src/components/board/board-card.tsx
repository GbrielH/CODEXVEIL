import type { CampaignVideo } from '@codexveil/database';
import {
  Clapperboard,
  Copy,
  Eye,
  EyeOff,
  Music,
  Pencil,
  Play,
  UserRound,
} from 'lucide-react-native';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { SpeechBalloon } from '@/components/campaign/speech-balloon';
import { Button } from '@/components/ui/button';
import { AppText, Badge, Card } from '@/components/ui/primitives';
import { palette, colors, radii, spacing } from '@/lib/theme';
import { boardItemLabel, musicCommand, type BoardColor, type BoxItem } from './items';
import type { BoardPerson } from './people';
import { ZoomImage } from './zoom-image';

/** As mesmas cores de nota do site. */
export const NOTE_FILL: Record<BoardColor, string> = {
  amber: palette.amber[300],
  violet: palette.arcane[300],
  sky: palette.silver[100],
  emerald: palette.verdigris[300],
  rose: palette.wine[200],
  slate: palette.parchment[200],
};

const minutes = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;

export type CardAction =
  'release' | 'hide' | 'edit' | 'openPdf' | 'openPerson' | 'playVideo' | 'playMusic' | 'copyMusic';

/** Um cartão do Quadro na lista do mestre. */
export const BoardCard = memo(function BoardCard({
  item,
  person,
  imageUrl,
  personImageUrl,
  video,
  targets,
  released,
  releasable,
  busy,
  readOnly,
  onAction,
}: {
  item: BoxItem;
  person: BoardPerson | undefined;
  imageUrl: string | undefined;
  personImageUrl: string | undefined;
  /** `null`: o vídeo foi apagado na Biblioteca. */
  video: CampaignVideo | null | undefined;
  /** "aceitaram → Reunião": os caminhos que saem deste cartão. */
  targets: string;
  released: boolean;
  releasable: boolean;
  busy: boolean;
  readOnly: boolean;
  onAction: (item: BoxItem, action: CardAction) => void;
}) {
  const act = (action: CardAction) => () => onAction(item, action);
  const editable = item.type === 'note' || item.type === 'text' || item.type === 'speech';
  return (
    <Card>
      <View style={styles.badges}>
        <Badge
          label={released ? 'Liberado aos jogadores' : 'Só você vê'}
          tone={released ? 'success' : 'neutral'}
        />
      </View>

      {item.type === 'note' ? (
        <View style={[styles.note, { backgroundColor: NOTE_FILL[item.color] }]}>
          <AppText selectable style={{ color: palette.ink[900] }}>
            {item.text.trim() || 'Nota vazia'}
          </AppText>
        </View>
      ) : null}
      {item.type === 'text' ? (
        <AppText selectable variant={item.size === 'lg' ? 'heading' : 'body'}>
          {item.text.trim() || 'Texto vazio'}
        </AppText>
      ) : null}
      {item.type === 'speech' ? (
        <SpeechBalloon speaker={item.speaker || 'Alguém fala'} color={item.color}>
          {item.text || 'Fala vazia'}
        </SpeechBalloon>
      ) : null}
      {item.type === 'image' ? (
        imageUrl ? (
          <ZoomImage url={imageUrl} label="Imagem do quadro" />
        ) : (
          <AppText variant="muted">
            A imagem não carregou. Puxe a tela para baixo para tentar de novo.
          </AppText>
        )
      ) : null}
      {item.type === 'character' ? (
        <View style={styles.row}>
          {personImageUrl ? (
            <ZoomImage
              url={personImageUrl}
              label={person?.name ?? item.name}
              style={styles.portrait}
            />
          ) : (
            <UserRound size={28} color={colors.fgAccent} />
          )}
          <View style={{ flex: 1 }}>
            <AppText variant="heading">{person?.name ?? item.name}</AppText>
            <AppText variant="small">
              {person
                ? [person.npcKind === 'npc' ? 'NPC' : 'Inimigo', person.subtitle]
                    .filter(Boolean)
                    .join(' · ')
                : 'A ficha foi apagada da Biblioteca.'}
            </AppText>
          </View>
        </View>
      ) : null}
      {item.type === 'pdf' ? <AppText variant="heading">{item.name}</AppText> : null}
      {item.type === 'video' ? (
        <View style={styles.row}>
          <Clapperboard size={24} color={colors.fgAccent} />
          <View style={{ flex: 1 }}>
            <AppText variant="heading">{video?.name ?? item.name}</AppText>
            <AppText variant="small">
              {video === null
                ? 'Este vídeo foi apagado da Biblioteca.'
                : video && !video.ready
                  ? 'O envio ainda não terminou.'
                  : `${video?.durationSeconds ? `${minutes(video.durationSeconds)} · ` : ''}Os jogadores só veem quando você tocar para a mesa.`}
            </AppText>
          </View>
        </View>
      ) : null}
      {item.type === 'music' ? (
        <View style={styles.row}>
          <Music size={24} color={colors.fgAccent} />
          <View style={{ flex: 1 }}>
            <AppText variant="heading">{item.name || item.link || 'Música sem nome'}</AppText>
            <AppText variant="small">
              Toca para quem está na Call com o Spotify conectado. Copiar serve para o bot de música
              do Discord.
            </AppText>
          </View>
        </View>
      ) : null}

      {targets ? <AppText variant="small">Caminhos: {targets}</AppText> : null}

      <View style={styles.actions}>
        {item.type === 'pdf' ? (
          <Button label="Abrir PDF" variant="secondary" loading={busy} onPress={act('openPdf')} />
        ) : null}
        {item.type === 'character' && person ? (
          <Button label="Abrir ficha" variant="secondary" onPress={act('openPerson')} />
        ) : null}
        {item.type === 'video' && video?.ready && !readOnly ? (
          <Button
            label="Tocar para a mesa"
            loading={busy}
            icon={<Play size={16} color={colors.primaryFg} />}
            onPress={act('playVideo')}
          />
        ) : null}
        {item.type === 'music' && musicCommand(item) ? (
          <>
            {readOnly ? null : (
              <Button
                label="Tocar na Call"
                loading={busy}
                icon={<Play size={16} color={colors.primaryFg} />}
                onPress={act('playMusic')}
              />
            )}
            <Button
              label="Copiar"
              variant="secondary"
              accessibilityLabel={`Copiar o comando da música ${item.name || item.link}`}
              icon={<Copy size={16} color={colors.fg} />}
              onPress={act('copyMusic')}
            />
          </>
        ) : null}
        {releasable && !readOnly ? (
          released ? (
            <Button
              label="Ocultar"
              variant="secondary"
              loading={busy}
              accessibilityLabel={`Ocultar dos jogadores: ${boardItemLabel(item).slice(0, 80)}`}
              icon={<EyeOff size={16} color={colors.fg} />}
              onPress={act('hide')}
            />
          ) : (
            <Button
              label="Liberar"
              loading={busy}
              accessibilityLabel={`Liberar aos jogadores: ${boardItemLabel(item).slice(0, 80)}`}
              icon={<Eye size={16} color={colors.primaryFg} />}
              onPress={act('release')}
            />
          )
        ) : null}
        {editable && !readOnly ? (
          <Button
            label="Editar"
            variant="ghost"
            disabled={busy}
            accessibilityLabel={`Editar: ${boardItemLabel(item).slice(0, 80)}`}
            icon={<Pencil size={16} color={colors.fgSecondary} />}
            onPress={act('edit')}
          />
        ) : null}
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  note: { padding: spacing[4], borderRadius: radii.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  portrait: { width: 64, aspectRatio: 1, borderRadius: radii.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
});
