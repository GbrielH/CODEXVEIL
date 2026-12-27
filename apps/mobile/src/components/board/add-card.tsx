import { CAMPAIGN_FILES_BUCKET, CAMPAIGN_MEDIA_BUCKET, type Board } from '@codexveil/database';
import { FileText, Film, ImageIcon, StickyNote } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';
import { newId, parseBoardItems, type BoxItem } from './items';
import { freeSpot } from './order';
import { editBoard } from './save';
import { TextSheet } from './text-sheet';
import { sendBoardImage, sendBoardPdf } from './uploads';
import { VideoUpload } from './video-upload';

type NewCard = BoxItem extends infer Item
  ? Item extends BoxItem
    ? Omit<Item, 'id' | 'x' | 'y'>
    : never
  : never;

/** Cria um cartão no quadro aberto, num lugar livre embaixo dos outros. Nada vai aos jogadores. */
export function AddCard({
  campaignId,
  sessionId,
  boardId,
  onAdded,
}: {
  campaignId: string;
  sessionId: string;
  boardId: string;
  onAdded: (board: Board) => Promise<void>;
}) {
  const toast = useToast();
  const [writing, setWriting] = useState(false);
  const [sending, setSending] = useState<'image' | 'pdf' | null>(null);

  const add = async (card: NewCard) => {
    const saved = await editBoard(getSupabase(), boardId, (items) => [
      ...items,
      { ...card, id: newId(), ...freeSpot(parseBoardItems(items)) },
    ]);
    toast({ tone: 'success', title: 'Cartão criado no fim do quadro. Só você vê.' });
    await onAdded(saved).catch(() => undefined);
  };
  const attempt = async (title: string, task: () => Promise<void>): Promise<boolean> => {
    try {
      await task();
      return true;
    } catch (cause) {
      toast({ tone: 'danger', title, description: failureMessage(cause) });
      return false;
    }
  };
  /** O arquivo enviado sai do armazenamento se o cartão não entrar no quadro. */
  const addFile = async (card: NewCard, bucket: string, path: string) => {
    try {
      await add(card);
    } catch (cause) {
      await getSupabase().storage.from(bucket).remove([path]);
      throw cause;
    }
  };

  const image = async () => {
    setSending('image');
    await attempt('A imagem não foi enviada', async () => {
      const sent = await sendBoardImage(campaignId);
      if (sent) await addFile({ type: 'image', ...sent }, CAMPAIGN_MEDIA_BUCKET, sent.path);
    });
    setSending(null);
  };
  const pdf = async () => {
    setSending('pdf');
    await attempt('O PDF não foi enviado', async () => {
      const sent = await sendBoardPdf(campaignId);
      if (sent)
        await addFile({ type: 'pdf', w: 260, h: 110, ...sent }, CAMPAIGN_FILES_BUCKET, sent.path);
    });
    setSending(null);
  };

  return (
    <View style={{ gap: spacing[2] }}>
      <AppText variant="eyebrow">Adicionar ao quadro</AppText>
      <View style={styles.row}>
        <Button
          label="Nota"
          variant="secondary"
          icon={<StickyNote size={16} color={colors.fg} />}
          onPress={() => setWriting(true)}
        />
        <Button
          label="Imagem"
          variant="secondary"
          loading={sending === 'image'}
          disabled={sending !== null}
          icon={<ImageIcon size={16} color={colors.fg} />}
          onPress={() => void image()}
        />
        <Button
          label="PDF"
          variant="secondary"
          loading={sending === 'pdf'}
          disabled={sending !== null}
          icon={<FileText size={16} color={colors.fg} />}
          onPress={() => void pdf()}
        />
        <VideoUpload
          campaignId={campaignId}
          sessionId={sessionId}
          label="Vídeo"
          icon={<Film size={16} color={colors.fg} />}
          onSent={async (video) => {
            await attempt('O vídeo ficou só na Biblioteca', () =>
              add({ type: 'video', w: 320, h: 200, videoId: video.id, name: video.name }),
            );
          }}
        />
      </View>
      <AppText variant="small">PDF até 20 MB. Vídeo MP4 ou WebM até 500 MB.</AppText>
      {writing ? (
        <TextSheet
          title="Nova nota"
          hint="A nota fica só para você até ser liberada."
          label="Texto da nota"
          initial=""
          saveLabel="Criar nota"
          onSave={(text) =>
            attempt('A nota não foi criada', () =>
              add({ type: 'note', color: 'amber', text, w: 220, h: 160 }),
            )
          }
          onClose={() => setWriting(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
});
