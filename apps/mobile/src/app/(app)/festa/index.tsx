import { PARTY_CODE_LENGTH, normalizePartyCode, partyStatusLabels } from '@codexveil/domain';
import {
  deletePartyRoom,
  joinPartyRoom,
  listMyPartyRooms,
  type PartyRoomSummary,
} from '@codexveil/database';
import { useRouter, type Href } from 'expo-router';
import { DoorOpen, PartyPopper, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { SectionHeader } from '@/components/ui/layout';
import { ListRow } from '@/components/ui/list-row';
import { AppText, Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { useAsyncData } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

/** Modo Festa no app: entrar com o código que o mestre mostra na tela e voltar para a sala. */
export default function PartyEntry() {
  const userId = useUserId();
  const router = useRouter();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();
  const { data, refreshing, reload } = useAsyncData(
    () => listMyPartyRooms(getSupabase()),
    `festa:${userId}`,
  );
  // Rota nova: os tipos do expo-router só se atualizam ao rodar o app; o caminho é este.
  const open = (id: string) => router.push(`/festa/${id}` as Href);

  const join = async () => {
    setBusy(true);
    try {
      open(await joinPartyRoom(getSupabase(), code));
      setCode('');
    } catch (error) {
      toast({ tone: 'danger', title: 'Não deu para entrar', description: failureMessage(error) });
    } finally {
      setBusy(false);
    }
  };
  const remove = async (room: PartyRoomSummary) => {
    const ok = await confirm({
      title: 'Apagar esta sala?',
      message: `“${room.title || 'Modo Festa'}”: a sala, o ranking e o histórico somem para todos.`,
      confirmLabel: 'Apagar',
      tone: 'danger',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await deletePartyRoom(getSupabase(), room.id);
      toast({ tone: 'success', title: 'Sala apagada' });
      reload();
    } catch (error) {
      toast({ tone: 'danger', title: 'Não deu para apagar', description: failureMessage(error) });
    } finally {
      setBusy(false);
    }
  };
  const live = data?.filter((room) => room.status !== 'fim') ?? [];
  const ended = data?.filter((room) => room.status === 'fim').slice(0, 10) ?? [];

  return (
    <Screen
      eyebrow="Mesa"
      title="Modo Festa"
      subtitle="O mestre narra na tela grande; você escreve a ação, vota na melhor e o d20 decide."
      refreshing={refreshing}
      onRefresh={reload}
    >
      <Card ornate>
        <AppText variant="heading">Entrar na sala</AppText>
        <Field
          label="Código da sala"
          value={code}
          onChangeText={(text) => setCode(normalizePartyCode(text))}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="K7M2Q"
          maxLength={PARTY_CODE_LENGTH + 2}
        />
        <Button
          label="Entrar"
          icon={<DoorOpen size={16} color={colors.primaryFg} />}
          disabled={code.length !== PARTY_CODE_LENGTH}
          loading={busy}
          onPress={() => void join()}
        />
        <AppText variant="small" style={{ color: colors.fgMuted }}>
          Quem cria a sala é o mestre, pelo site. Se você fechar o app, volte por aqui: a sala e o
          herói continuam seus.
        </AppText>
      </Card>
      {live.length ? (
        <>
          <SectionHeader
            icon={<PartyPopper size={14} color={colors.fgAccent} />}
            title="Voltar para a sala"
          />
          {live.map((room) => (
            <ListRow
              key={room.id}
              title={room.title || 'Modo Festa'}
              subtitle={`${room.isGm ? 'Mestre' : 'Jogador'} · ${partyStatusLabels[room.status]}`}
              meta={room.code}
              onPress={() => open(room.id)}
            />
          ))}
        </>
      ) : null}
      {ended.length ? (
        <>
          <SectionHeader title="Partidas encerradas" />
          {ended.map((room) => (
            <ListRow
              key={room.id}
              title={room.title || 'Modo Festa'}
              subtitle={
                room.isGm ? 'Você foi o mestre · ranking e histórico' : 'Ranking e histórico'
              }
              meta={room.code}
              onPress={() => open(room.id)}
              trailing={
                room.isGm ? (
                  <IconButton
                    icon={<Trash2 size={18} color={colors.danger} />}
                    accessibilityLabel={`Apagar a sala ${room.title || room.code}`}
                    disabled={busy}
                    onPress={() => void remove(room)}
                  />
                ) : undefined
              }
            />
          ))}
        </>
      ) : null}
    </Screen>
  );
}
