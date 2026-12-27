import {
  acceptFriend,
  getMyFriendCode,
  listFriends,
  listKnownPeople,
  removeFriend,
  requestFriend,
  type Friend,
  type KnownPerson,
} from '@codexveil/database';
import * as Clipboard from 'expo-clipboard';
import { Copy, UserPlus } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { AppText, Card } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { useAsyncData } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';

function PersonRow({
  person,
  children,
}: {
  person: Pick<KnownPerson, 'displayName' | 'avatarIcon'>;
  children: ReactNode;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2] }}>
      <Avatar name={person.displayName} icon={person.avatarIcon} size={36} />
      <AppText style={{ flexGrow: 1, flexShrink: 1, flexBasis: 110 }} numberOfLines={2}>
        {person.displayName}
      </AppText>
      <View style={{ flexDirection: 'row', gap: spacing[2] }}>{children}</View>
    </View>
  );
}

const Heading = ({ children }: { children: string }) => (
  <AppText accessibilityRole="header" style={{ fontFamily: fonts.sansSemiBold }}>
    {children}
  </AppText>
);

const asked = (status: 'pending' | 'accepted') =>
  status === 'accepted' ? 'Agora vocês são amigos!' : 'Pedido enviado.';

/** Amigos no Perfil, com o mesmo que a página do site: código, pedidos, amigos e sugestões. */
export function FriendsCard() {
  const userId = useUserId();
  const toast = useToast();
  const confirm = useConfirm();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const { data, error, reload } = useAsyncData(async () => {
    const client = getSupabase();
    const [myCode, friends, known] = await Promise.all([
      getMyFriendCode(client, userId),
      listFriends(client, userId),
      listKnownPeople(client, userId),
    ]);
    return { myCode, friends, known };
  }, `amigos:${userId}`);

  const run = async (key: string, action: () => Promise<string>) => {
    setBusy(key);
    try {
      toast({ tone: 'success', title: await action() });
      reload();
    } catch (cause) {
      toast({ tone: 'danger', title: 'Não deu certo', description: failureMessage(cause) });
    } finally {
      setBusy(null);
    }
  };
  const remove = (friend: Friend, success: string) =>
    run(friend.friendshipId, async () => {
      await removeFriend(getSupabase(), friend.friendshipId);
      return success;
    });

  const title = (
    <AppText variant="heading" accessibilityRole="header">
      Amigos
    </AppText>
  );
  if (!data)
    return (
      <Card>
        {title}
        <AppText variant="small">
          {error ? 'Não deu para ver os seus amigos agora.' : 'Carregando os seus amigos…'}
        </AppText>
        {error ? <Button label="Tentar de novo" variant="secondary" onPress={reload} /> : null}
      </Card>
    );

  const of = (status: Friend['status']) => data.friends.filter((item) => item.status === status);
  const incoming = of('incoming');
  const accepted = of('accepted');
  const outgoing = of('outgoing');
  const linked = new Set(data.friends.map((friend) => friend.userId));
  const suggestions = data.known.filter((person) => !linked.has(person.userId));

  return (
    <Card>
      {title}
      {incoming.length ? (
        <>
          <Heading>Pedidos recebidos</Heading>
          {incoming.map((friend) => (
            <PersonRow key={friend.friendshipId} person={friend}>
              <Button
                label="Aceitar"
                accessibilityLabel={`Aceitar ${friend.displayName}`}
                compact
                disabled={busy !== null}
                loading={busy === friend.friendshipId}
                onPress={() =>
                  void run(friend.friendshipId, async () => {
                    await acceptFriend(getSupabase(), friend.friendshipId);
                    return 'Agora vocês são amigos!';
                  })
                }
              />
              <Button
                label="Recusar"
                accessibilityLabel={`Recusar ${friend.displayName}`}
                compact
                variant="ghost"
                disabled={busy !== null}
                onPress={() => void remove(friend, 'Pedido recusado.')}
              />
            </PersonRow>
          ))}
        </>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
        <View style={{ flex: 1 }}>
          <AppText variant="small">Seu código de amigo</AppText>
          <AppText selectable style={{ color: colors.fgAccent, letterSpacing: 2 }}>
            {data.myCode}
          </AppText>
        </View>
        <Button
          label="Copiar"
          accessibilityLabel="Copiar o seu código de amigo"
          compact
          variant="secondary"
          icon={<Copy size={16} color={colors.fg} />}
          onPress={() =>
            void Clipboard.setStringAsync(data.myCode).then(() =>
              toast({ tone: 'success', title: 'Código copiado.' }),
            )
          }
        />
      </View>
      <Field
        label="Adicionar pelo código da pessoa"
        value={code}
        onChangeText={setCode}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={12}
      />
      <Button
        label="Enviar pedido"
        variant="secondary"
        icon={<UserPlus size={16} color={colors.fg} />}
        disabled={!code.trim() || busy !== null}
        loading={busy === 'pedir'}
        onPress={() =>
          void run('pedir', async () => {
            const status = await requestFriend(getSupabase(), { code: code.trim() });
            setCode('');
            return asked(status);
          })
        }
      />
      <Heading>{`Seus amigos (${accepted.length})`}</Heading>
      {accepted.length ? (
        accepted.map((friend) => (
          <PersonRow key={friend.friendshipId} person={friend}>
            <Button
              label="Desfazer"
              accessibilityLabel={`Desfazer amizade com ${friend.displayName}`}
              compact
              variant="ghost"
              disabled={busy !== null}
              onPress={() =>
                void confirm({
                  title: `Desfazer a amizade com ${friend.displayName}?`,
                  message:
                    'As fichas compartilhadas entre vocês deixam de aparecer. Convites já enviados continuam valendo.',
                  confirmLabel: 'Desfazer',
                  tone: 'danger',
                }).then((yes) => {
                  if (yes) void remove(friend, 'Amizade desfeita.');
                })
              }
            />
          </PersonRow>
        ))
      ) : (
        <AppText variant="small">
          Nenhum amigo ainda. Envie o seu código ou adicione quem joga com você.
        </AppText>
      )}
      {outgoing.length ? (
        <>
          <Heading>Pedidos enviados</Heading>
          {outgoing.map((friend) => (
            <PersonRow key={friend.friendshipId} person={friend}>
              <Button
                label="Cancelar"
                accessibilityLabel={`Cancelar o pedido para ${friend.displayName}`}
                compact
                variant="ghost"
                disabled={busy !== null}
                onPress={() => void remove(friend, 'Pedido cancelado.')}
              />
            </PersonRow>
          ))}
        </>
      ) : null}
      {suggestions.length ? (
        <>
          <Heading>Quem joga com você</Heading>
          {suggestions.map((person) => (
            <PersonRow key={person.userId} person={person}>
              <Button
                label="Adicionar"
                accessibilityLabel={`Adicionar ${person.displayName}`}
                compact
                variant="secondary"
                disabled={busy !== null}
                loading={busy === person.userId}
                onPress={() =>
                  void run(person.userId, async () =>
                    asked(await requestFriend(getSupabase(), { userId: person.userId })),
                  )
                }
              />
            </PersonRow>
          ))}
        </>
      ) : null}
    </Card>
  );
}
