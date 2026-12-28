import {
  listCampaignAttendance,
  setMyAttendance,
  type AttendanceStatus,
} from '@codexveil/database';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { AppText, Card } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { useAsyncData } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';

/** Confirmar presença numa sessão agendada (jogador). */
export function AttendanceCard({
  sessionId,
  campaignId,
  inline = false,
}: {
  sessionId: string;
  campaignId: string;
  /** Dentro de outro cartão: só a pergunta e os botões, sem moldura. */
  inline?: boolean;
}) {
  const userId = useUserId();
  const toast = useToast();
  const { data, mutate } = useAsyncData(
    () => listCampaignAttendance(getSupabase(), campaignId),
    `presenca:${campaignId}`,
  );
  const status: AttendanceStatus | null = data?.[sessionId]?.[userId] ?? null;
  const answer = async (next: AttendanceStatus) => {
    try {
      await setMyAttendance(getSupabase(), sessionId, campaignId, userId, next);
      mutate((current) => ({
        ...current,
        [sessionId]: { ...(current[sessionId] ?? {}), [userId]: next },
      }));
      toast({
        tone: 'success',
        title: next === 'yes' ? 'Presença confirmada.' : 'Ausência avisada ao mestre.',
      });
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'A resposta não foi salva',
        description: failureMessage(cause),
      });
    }
  };
  const text =
    status === 'yes'
      ? 'Você confirmou presença.'
      : status === 'no'
        ? 'Você avisou que não vai.'
        : 'Você vai a esta sessão?';
  const buttons = (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Button
        label="Vou"
        compact
        variant={status === 'yes' ? 'primary' : 'secondary'}
        onPress={() => void answer('yes')}
      />
      <Button
        label="Não vou"
        compact
        variant={status === 'no' ? 'danger' : 'secondary'}
        onPress={() => void answer('no')}
      />
    </View>
  );
  if (inline)
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <AppText variant="muted" style={{ flexGrow: 1 }}>
          {text}
        </AppText>
        {buttons}
      </View>
    );
  return (
    <Card>
      <AppText variant="heading">Presença</AppText>
      <AppText variant="muted">{text}</AppText>
      {buttons}
    </Card>
  );
}
