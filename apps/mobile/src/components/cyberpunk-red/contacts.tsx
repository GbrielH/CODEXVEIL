import { getCpContacts, sendCpContact, type CpAgenda } from '@codexveil/database';
import { useEffect, useState } from 'react';
import { AppState, Image, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { PickerField } from '@/components/ui/picker';
import { AppText, Card } from '@/components/ui/primitives';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { spacing } from '@/lib/theme';

export function Contacts({ characterId }: { characterId: string }) {
  const [agenda, setAgenda] = useState<CpAgenda | null>(null);
  const [search, setSearch] = useState('');
  const [recipient, setRecipient] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    let pending = false;
    const load = async () => {
      if (pending) return;
      pending = true;
      try {
        const next = await getCpContacts(getSupabase(), characterId);
        if (active) setAgenda(next);
      } catch (error) {
        if (active) {
          setAgenda(null);
          setNotice(failureMessage(error));
        }
      } finally {
        pending = false;
      }
    };
    void load();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void load();
    }, 15_000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load();
    });
    return () => {
      active = false;
      clearInterval(timer);
      subscription.remove();
    };
  }, [characterId, revision]);

  const send = async (id: string) => {
    if (!recipient || sending) return;
    setSending(true);
    try {
      await sendCpContact(getSupabase(), characterId, recipient, id);
      setNotice('Contato enviado.');
    } catch (error) {
      setNotice(failureMessage(error));
    } finally {
      setSending(false);
      setRevision((value) => value + 1);
    }
  };
  const term = search.trim().toLocaleLowerCase('pt-BR');
  const contacts =
    agenda?.contacts.filter((contact) =>
      `${contact.name} ${contact.line}`.toLocaleLowerCase('pt-BR').includes(term),
    ) ?? [];
  const canSend = Boolean(agenda?.people.some((person) => person.id === recipient));

  return (
    <View style={{ gap: spacing[3] }}>
      <Card>
        <PickerField
          label="Enviar para"
          placeholder="Escolha um personagem"
          value={recipient}
          options={(agenda?.people ?? []).map(({ id, name }) => ({ value: id, label: name }))}
          onChange={setRecipient}
        />
        <Button
          label="Enviar meu contato"
          disabled={!canSend || sending}
          onPress={() => void send(characterId)}
        />
        <Button
          variant="secondary"
          label="Atualizar"
          onPress={() => setRevision((value) => value + 1)}
        />
        {agenda && !agenda.people.length ? (
          <AppText variant="muted">Ainda não há outro jogador com ficha nesta mesa.</AppText>
        ) : null}
        {notice ? <AppText accessibilityLiveRegion="polite">{notice}</AppText> : null}
      </Card>
      {agenda ? (
        <>
          <Field
            label="Buscar contato"
            placeholder="Nome ou descrição"
            value={search}
            onChangeText={setSearch}
          />
          {contacts.map((contact) => (
            <Card key={contact.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
                {contact.photo ? (
                  <Image
                    source={{ uri: contact.photo }}
                    style={{ width: 56, height: 56, borderRadius: 28 }}
                  />
                ) : null}
                <View style={{ flex: 1 }}>
                  <AppText variant="heading">{contact.name}</AppText>
                  {contact.line ? <AppText>{contact.line}</AppText> : null}
                  <AppText variant="muted">
                    {contact.sentBy ? `Enviado por ${contact.sentBy}` : 'Liberado pelo mestre'}
                  </AppText>
                </View>
              </View>
              <Button
                variant="secondary"
                label="Enviar contato"
                disabled={!canSend || sending || recipient === contact.id}
                onPress={() => void send(contact.id)}
              />
            </Card>
          ))}
          {!contacts.length ? (
            <AppText variant="muted">
              {term ? 'Nenhum contato encontrado.' : 'Sua agenda ainda está vazia.'}
            </AppText>
          ) : null}
        </>
      ) : !notice ? (
        <AppText>Carregando contatos…</AppText>
      ) : null}
    </View>
  );
}
