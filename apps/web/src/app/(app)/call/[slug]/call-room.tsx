'use client';

import {
  decideCallParticipant,
  endCallRoom,
  inviteToCall,
  listCallParticipants,
  type CallParticipant,
  type CallRoomSummary,
} from '@codexveil/database';
import { Check, Copy, Crown, Hourglass, PhoneOff, UserPlus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useActiveCall } from '@/components/call/active-call';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { SpeakerBar } from '@/components/call/speaker-bar';
import { CallUsageMeter, useCallUsage } from '@/components/call/call-usage';
import { TranscriptPanel } from '@/components/call/transcript-panel';
import {
  CallPreview,
  defaultCallMedia,
  type CallMediaChoice,
} from '@/components/call/call-preview';
import { MusicFallback, SpotifyConnect } from '@/components/call/spotify-connect';
import { VoiceEffectsCard } from '@/components/call/voice-effects-card';
import { useConfirm } from '@/components/ui/use-confirm';
import { cx } from '@/lib/cx';
import { failureMessage } from '@/lib/client-errors';
import { callPath, routes } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useRealtimeRefresh } from '@/lib/use-realtime';

type Entry =
  | { state: 'preview' }
  | { state: 'loading' }
  | { state: 'waiting' }
  | { state: 'ready' }
  | { state: 'error'; message: string };

/**
 * Sala de call: mostra a prévia de som e imagem, pede o token ao servidor (que confere as regras da sala), mostra a espera de
 * aprovação e abre a chamada do LiveKit, com a lista de quem está na mesa e o personagem de cada um.
 */
export function CallRoomView({
  room,
  isOwner,
  transcriptionEnabled,
  userId,
  friends,
}: {
  room: CallRoomSummary;
  isOwner: boolean;
  transcriptionEnabled: boolean;
  userId: string;
  friends: { id: string; name: string }[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [confirm, confirmDialog] = useConfirm();
  const active = useActiveCall();
  // A call vive no layout (continua ao trocar de página); aqui só a página dela.
  const inThisCall = active?.call?.roomId === room.id;
  const [entry, setEntry] = useState<Entry>(
    room.status === 'ended'
      ? { state: 'error', message: 'Esta call já foi encerrada.' }
      : inThisCall
        ? { state: 'ready' }
        : { state: 'preview' },
  );
  const [media, setMedia] = useState<CallMediaChoice>(defaultCallMedia);
  const [participants, setParticipants] = useState<CallParticipant[]>([]);
  const [invited, setInvited] = useState<string[]>([]);
  const usage = useCallUsage(room.id, entry.state === 'ready' && inThisCall);

  const requestToken = useCallback(async () => {
    try {
      const response = await fetch('/api/call/token', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ roomId: room.id }),
      });
      const body = (await response.json()) as {
        status?: string;
        token?: string;
        url?: string;
        error?: string;
      };
      if (body.token && body.url) {
        active?.join({
          roomId: room.id,
          slug: room.slug,
          title: room.title || 'Call',
          token: body.token,
          url: body.url,
          transcriptionEnabled,
          isOwner,
          media,
        });
        setEntry({ state: 'ready' });
      } else if (body.status === 'waiting') setEntry({ state: 'waiting' });
      else if (body.status === 'denied')
        setEntry({ state: 'error', message: 'Quem criou a sala recusou a sua entrada.' });
      else setEntry({ state: 'error', message: body.error ?? 'Não foi possível entrar na call.' });
    } catch {
      setEntry({ state: 'error', message: 'Sem conexão com o servidor. Tente de novo.' });
    }
  }, [active, isOwner, media, room.id, room.slug, room.title, transcriptionEnabled]);

  const reloadParticipants = useCallback(() => {
    listCallParticipants(getSupabaseBrowserClient(), room.id)
      .then(setParticipants)
      .catch(() => undefined);
  }, [room.id]);

  useEffect(() => {
    if (room.status === 'ended' || entry.state !== 'loading') return;
    // Fora do ciclo do efeito: o pedido de token atualiza o estado só quando responde.
    const timer = window.setTimeout(() => void requestToken(), 0);
    return () => window.clearTimeout(timer);
  }, [requestToken, room.status, entry.state]);

  // Sala de espera e lista: atualizam sozinhas quando alguém entra, sai ou é aprovado.
  useRealtimeRefresh(
    `call:${room.id}`,
    [{ table: 'call_participants', filter: `room_id=eq.${room.id}` }],
    () => {
      // Pedir a entrada também mexe nesta lista: só pede de novo quando a resposta já chegou.
      listCallParticipants(getSupabaseBrowserClient(), room.id)
        .then((people) => {
          setParticipants(people);
          const mine = people.find((person) => person.userId === userId);
          if (entry.state === 'waiting' && mine && mine.status !== 'waiting') void requestToken();
        })
        .catch(() => undefined);
    },
  );
  useEffect(() => {
    reloadParticipants();
  }, [reloadParticipants]);
  // Alguém entrou ou saiu do áudio: busca nome e personagem na hora, sem esperar o banco avisar.
  const liveKey = inThisCall ? (active?.liveIdentities ?? []).join('|') : '';
  useEffect(() => {
    if (liveKey) reloadParticipants();
  }, [liveKey, reloadParticipants]);

  const end = async () => {
    const ok = await confirm({
      title: 'Encerrar a call para todos?',
      description: 'Ninguém mais consegue entrar nesta sala.',
      confirmLabel: 'Encerrar',
    });
    if (!ok) return;
    try {
      await endCallRoom(getSupabaseBrowserClient(), room.id);
      if (inThisCall) await active?.leave();
      router.push(routes.call);
    } catch (error) {
      toast({ tone: 'danger', title: failureMessage(error, 'A call não foi encerrada.') });
    }
  };

  const decide = async (person: CallParticipant, approve: boolean) => {
    try {
      await decideCallParticipant(getSupabaseBrowserClient(), room.id, person.userId, approve);
      reloadParticipants();
    } catch (error) {
      toast({ tone: 'danger', title: failureMessage(error, 'A resposta não foi enviada.') });
    }
  };

  const link = typeof window !== 'undefined' ? window.location.href : '';
  const waiting = participants.filter((entry) => entry.status === 'waiting');
  // Dentro da call, quem está na mesa é quem está conectado agora; fora dela, o que o banco sabe.
  const live = liveKey ? new Set(liveKey.split('|')) : null;
  const present = participants.filter(
    (entry) => entry.status === 'approved' && (live ? live.has(entry.userId) : !entry.leftAt),
  );
  const canInvite =
    isOwner ||
    participants.some((person) => person.userId === userId && person.status === 'approved');
  const isMaster = participants.some(
    (person) => person.userId === userId && person.role === 'master',
  );

  return (
    <div className="flex flex-col gap-4">
      {confirmDialog}
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-2xl text-fg">{room.title || 'Call'}</h1>
          <p className="text-sm text-fg-muted">
            {room.campaignName ? `${room.campaignName} · ` : ''}Criada por {room.ownerName}
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          icon={<Copy className="h-4 w-4" />}
          onClick={() =>
            void navigator.clipboard
              .writeText(`${link}\nCódigo: ${room.code}`)
              .then(() => toast({ tone: 'success', title: 'Link e código copiados.' }))
          }
        >
          <span className="font-mono">{room.code}</span>
        </Button>
        {isOwner ? (
          <Button
            size="sm"
            variant="danger"
            icon={<PhoneOff className="h-4 w-4" />}
            onClick={() => void end()}
          >
            Encerrar para todos
          </Button>
        ) : null}
      </div>

      {isOwner && waiting.length ? (
        <Card ornate>
          <CardHeader
            title="Sala de espera"
            description="Estas pessoas pediram para entrar. Elas só ouvem a call depois que você aprovar."
          />
          <ul className="flex flex-col gap-2">
            {waiting.map((person) => (
              <li key={person.userId} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 basis-32 truncate">{person.displayName}</span>
                <Button
                  variant="secondary"
                  icon={<Check className="h-4 w-4" aria-hidden="true" />}
                  aria-label={`Aprovar ${person.displayName}`}
                  onClick={() => void decide(person, true)}
                >
                  Aprovar
                </Button>
                <Button
                  variant="ghost"
                  icon={<X className="h-4 w-4" aria-hidden="true" />}
                  aria-label={`Recusar ${person.displayName}`}
                  onClick={() => void decide(person, false)}
                >
                  Recusar
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_18rem] xl:items-start">
        <div
          className={cx(
            'relative overflow-hidden rounded-xl border border-line',
            entry.state === 'preview' ? 'bg-card' : 'bg-black',
          )}
        >
          {entry.state === 'ready' && inThisCall ? (
            <div ref={active?.setStage} style={{ height: '70vh' }} />
          ) : entry.state === 'ready' ? (
            <div className="flex h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-fg">Você saiu da call.</p>
              <Button onClick={() => setEntry({ state: 'preview' })}>Entrar de novo</Button>
            </div>
          ) : entry.state === 'preview' ? (
            <CallPreview
              initial={media}
              note={
                active?.call && !inThisCall
                  ? `Você está em outra call (${active.call.title}). Ao entrar aqui, você sai de lá.`
                  : room.accessMode === 'lobby' && !isOwner
                    ? 'Esta sala tem sala de espera: quem a criou aprova a sua entrada.'
                    : undefined
              }
              onJoin={(choice) => {
                setMedia(choice);
                setEntry({ state: 'loading' });
              }}
            />
          ) : (
            <div className="flex h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
              {entry.state === 'loading' ? (
                <p className="text-fg-muted">Abrindo a sala…</p>
              ) : entry.state === 'waiting' ? (
                <>
                  <Hourglass className="h-8 w-8 text-fg-accent" aria-hidden="true" />
                  <p className="text-fg">Aguardando quem criou a sala aprovar a sua entrada.</p>
                  <p className="text-sm text-fg-muted">A tela entra sozinha quando aprovarem.</p>
                </>
              ) : (
                <>
                  <Alert tone="danger">{entry.message}</Alert>
                  <Button variant="secondary" onClick={() => router.push(routes.call)}>
                    Voltar
                  </Button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <CallUsageMeter usage={usage} />

          <Card>
            <CardHeader title="Na mesa" description="Quem está na call e com qual personagem." />
            {present.length === 0 ? (
              <p className="text-sm text-fg-muted">
                {inThisCall ? 'Ninguém ainda.' : 'A lista aparece quando você entrar.'}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {present.map((person) => (
                  <li key={person.userId} className="flex items-center gap-2 text-sm">
                    {person.role === 'master' ? (
                      <Crown className="h-4 w-4 text-amber-300" aria-label="Mestre" />
                    ) : (
                      <span className="h-4 w-4" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span
                        className={cx(
                          'block truncate',
                          person.userId === userId && 'text-fg-accent',
                        )}
                      >
                        {person.role === 'master'
                          ? 'Mestre'
                          : (person.characterName ?? person.displayName)}
                      </span>
                      <span className="block truncate text-xs text-fg-muted">
                        {person.displayName}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {inThisCall ? (
            <Card>
              <MusicFallback />
            </Card>
          ) : (
            <SpotifyConnect returnTo={callPath(room.slug)} />
          )}

          {entry.state === 'ready' && inThisCall && isMaster ? <VoiceEffectsCard /> : null}

          {entry.state === 'ready' && isMaster ? <SpeakerBar roomId={room.id} /> : null}

          <TranscriptPanel
            roomId={room.id}
            initialEnabled={transcriptionEnabled}
            isOwner={isOwner}
            canEdit={isOwner || isMaster}
            header={{ campaign: room.campaignName, title: room.title || 'Call' }}
          />

          {friends.length && canInvite ? (
            <Card>
              <CardHeader
                title="Convidar amigos"
                description="O convite aparece para eles na hora."
              />
              <ul className="flex flex-col gap-2">
                {friends.map((friend) => (
                  <li key={friend.id} className="flex items-center gap-2 text-sm">
                    <span className="flex-1 truncate">{friend.name}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={invited.includes(friend.id)}
                      icon={<UserPlus className="h-4 w-4" />}
                      onClick={async () => {
                        try {
                          await inviteToCall(getSupabaseBrowserClient(), room.id, friend.id);
                          setInvited((current) => [...current, friend.id]);
                          toast({ tone: 'success', title: `${friend.name} foi convidado.` });
                        } catch (error) {
                          toast({
                            tone: 'danger',
                            title: failureMessage(error, 'O convite não foi enviado.'),
                          });
                        }
                      }}
                    >
                      {invited.includes(friend.id) ? 'Convidado' : 'Convidar'}
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
