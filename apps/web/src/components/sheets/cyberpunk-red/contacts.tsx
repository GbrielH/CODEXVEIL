'use client';

import { getCpContacts, sendCpContact, type CpAgenda, type CpContact } from '@codexveil/database';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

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
        const next = await getCpContacts(getSupabaseBrowserClient(), characterId);
        if (active) setAgenda(next);
      } catch (error) {
        if (active) {
          setAgenda(null);
          setNotice(failureMessage(error, 'Não deu certo agora. Tente de novo.'));
        }
      } finally {
        pending = false;
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 15_000);
    const focus = () => void load();
    window.addEventListener('focus', focus);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', focus);
    };
  }, [characterId, revision]);

  const send = async (id: string) => {
    if (!recipient || sending) return;
    setSending(true);
    try {
      await sendCpContact(getSupabaseBrowserClient(), characterId, recipient, id);
      setNotice('Contato enviado.');
    } catch (error) {
      setNotice(failureMessage(error, 'Não deu certo agora. Tente de novo.'));
    } finally {
      setSending(false);
      setRevision((value) => value + 1);
    }
  };

  const term = search.trim().toLocaleLowerCase('pt-BR');
  const matches = (contact: CpContact) =>
    `${contact.name} ${contact.line}`.toLocaleLowerCase('pt-BR').includes(term);
  const contacts = agenda?.contacts.filter(matches) ?? [];
  const canSend = Boolean(agenda?.people.some((person) => person.id === recipient));

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          Enviar para
          <select
            className="rounded-md border border-border bg-surface p-3"
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
          >
            <option value="">Escolha um personagem</option>
            {agenda?.people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </label>
        <Button disabled={!canSend || sending} onClick={() => void send(characterId)}>
          Enviar meu contato
        </Button>
        <Button variant="secondary" onClick={() => setRevision((value) => value + 1)}>
          Atualizar
        </Button>
      </div>
      {agenda && !agenda.people.length ? (
        <p className="text-sm text-fg-muted">Ainda não há outro jogador com ficha nesta mesa.</p>
      ) : null}
      {notice ? <p role="status">{notice}</p> : null}
      {agenda ? (
        <>
          <label className="flex flex-col gap-1 text-sm">
            Buscar contato
            <input
              className="rounded-md border border-border bg-surface p-3"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nome ou descrição"
            />
          </label>
          {contacts.length ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {contacts.map((contact) => (
                <li
                  key={contact.id}
                  className="flex flex-col gap-3 rounded-lg border border-border p-4"
                >
                  <div className="flex items-center gap-3">
                    {contact.photo ? (
                      // eslint-disable-next-line @next/next/no-img-element -- URL assinada do Storage.
                      <img
                        src={contact.photo}
                        alt=""
                        className="size-14 rounded-full object-cover"
                      />
                    ) : null}
                    <div className="min-w-0 break-words">
                      <strong>{contact.name}</strong>
                      {contact.line ? <p className="text-sm">{contact.line}</p> : null}
                      <p className="text-xs text-fg-muted">
                        {contact.sentBy ? `Enviado por ${contact.sentBy}` : 'Liberado pelo mestre'}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    disabled={!canSend || sending || recipient === contact.id}
                    onClick={() => void send(contact.id)}
                  >
                    Enviar contato
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-fg-muted">
              {term ? 'Nenhum contato encontrado.' : 'Sua agenda ainda está vazia.'}
            </p>
          )}
        </>
      ) : !notice ? (
        <p role="status">Carregando contatos…</p>
      ) : null}
    </section>
  );
}
