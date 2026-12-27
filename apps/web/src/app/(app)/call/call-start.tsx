'use client';

import { sessionLabel } from '@codexveil/domain';
import {
  callAccessModeLabels,
  createCallRoom,
  findCallRoom,
  listSessions,
  type CallAccessMode,
} from '@codexveil/database';
import { DoorOpen, Plus } from 'lucide-react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { CallUsageMeter, useCallUsage } from '@/components/call/call-usage';
import { Card, CardHeader } from '@/components/ui/card';
import { SelectField, TextField } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/use-confirm';
import { failureMessage } from '@/lib/client-errors';
import { callPath } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

function CreatedRoom({
  room,
  onAnother,
}: {
  room: { slug: string; code: string; title: string };
  onAnother: () => void;
}) {
  const path = callPath(room.slug);
  const link = `${window.location.origin}${path}`;
  return (
    <div className="flex flex-col gap-4" role="status">
      <div className="rounded-md border border-line bg-sunken p-3">
        <p className="text-sm break-words text-fg">{room.title}</p>
        <p className="mt-1 font-mono text-2xl text-fg-accent">{room.code}</p>
        <p className="mt-1 text-xs break-all text-fg-muted">{link}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink href={path as Route}>Abrir a sala</ButtonLink>
        <CopyButton
          value={`Call: ${room.title}\n${link}\nCódigo: ${room.code}`}
          label="Copiar convite"
        />
        <Button variant="ghost" onClick={onAnother}>
          Criar outra
        </Button>
      </div>
      <p className="text-xs text-fg-muted">
        A sala fica em “Salas abertas”, aqui nesta página. Se ninguém entrar nem sair por 6 horas,
        ela se encerra sozinha.
      </p>
    </div>
  );
}

/** Criar sala (com campanha e sessão opcionais) e entrar por código ou link. */
export function CallStart({ campaigns }: { campaigns: { id: string; name: string }[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [confirm, confirmDialog] = useConfirm();
  const usage = useCallUsage();
  const [mode, setMode] = useState<CallAccessMode>('lobby');
  const [campaignId, setCampaignId] = useState('');
  const [sessions, setSessions] = useState<{ id: string; label: string }[]>([]);
  const [sessionId, setSessionId] = useState('');
  const [code, setCode] = useState('');
  const [created, setCreated] = useState<{ slug: string; code: string; title: string } | null>(
    null,
  );
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);

  // Sessões da campanha escolhida (a transcrição saberá quem joga com quem).
  useEffect(() => {
    if (!campaignId) return;
    let active = true;
    listSessions(getSupabaseBrowserClient(), campaignId)
      .then((list) => {
        if (!active) return;
        setSessions(
          list.map((session) => ({
            id: session.id,
            label: `${sessionLabel(session)}: ${session.title}`,
          })),
        );
        const live = list.find((session) => session.status === 'in_progress') ?? list.at(-1);
        setSessionId(live?.id ?? '');
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [campaignId]);

  const create = async () => {
    if (!campaignId) return;
    if (usage?.exhausted) {
      const proceed = await confirm({
        title: 'O limite do mês acabou; a call pode cair',
        description:
          'A contagem é uma estimativa. Você ainda pode criar a sala se quiser continuar.',
        confirmLabel: 'Criar mesmo assim',
      });
      if (!proceed) return;
    }
    setBusy('create');
    try {
      // O nome da sala é o da campanha (com a sessão, quando escolhida).
      const title = [
        campaigns.find((campaign) => campaign.id === campaignId)?.name,
        sessions.find((session) => session.id === sessionId)?.label,
      ]
        .filter(Boolean)
        .join(' · ')
        .slice(0, 80);
      const room = await createCallRoom(getSupabaseBrowserClient(), {
        title,
        accessMode: mode,
        campaignId,
        sessionId: sessionId || null,
      });
      setCreated({ slug: room.slug, code: room.code, title });
      router.refresh();
    } catch (error) {
      toast({ tone: 'danger', title: failureMessage(error, 'A sala não foi criada.') });
    } finally {
      setBusy(null);
    }
  };

  const join = async () => {
    // Aceita o código (RUNA-4821) ou o link inteiro (terminando no slug da sala).
    const ref = code.trim().split('/').filter(Boolean).at(-1) ?? '';
    if (!ref) return;
    setBusy('join');
    try {
      const room = await findCallRoom(getSupabaseBrowserClient(), ref);
      if (!room) {
        toast({ tone: 'warning', title: 'Nenhuma sala com esse código.' });
        setBusy(null);
        return;
      }
      router.push(callPath(room.slug) as Route);
    } catch (error) {
      toast({ tone: 'danger', title: failureMessage(error, 'Não foi possível achar a sala.') });
      setBusy(null);
    }
  };

  return (
    <>
      {confirmDialog}
      <CallUsageMeter usage={usage} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card ornate>
          <CardHeader
            icon={<Plus className="h-5 w-5" aria-hidden="true" />}
            title={created ? 'Sala criada' : 'Criar sala'}
            description={
              created
                ? 'Mande o convite para o grupo. Você entra quando quiser.'
                : 'Gera um link e um código para chamar o grupo. Criar não coloca você na call.'
            }
          />
          {created ? (
            <CreatedRoom room={created} onAnother={() => setCreated(null)} />
          ) : (
            <div className="flex flex-col gap-3">
              <SelectField
                id="call-campaign"
                label="Campanha (nome da sala)"
                value={campaignId}
                onChange={(event) => {
                  setCampaignId(event.target.value);
                  // As sessões são da campanha anterior: não podem ir junto com a nova.
                  setSessions([]);
                  setSessionId('');
                }}
              >
                <option value="">Escolha a campanha…</option>
                {campaigns.map((campaign) => (
                  <option key={campaign.id} value={campaign.id}>
                    {campaign.name}
                  </option>
                ))}
              </SelectField>
              {campaignId && sessions.length ? (
                <SelectField
                  id="call-session"
                  label="Sessão"
                  value={sessionId}
                  onChange={(event) => setSessionId(event.target.value)}
                >
                  <option value="">Nenhuma</option>
                  {sessions.map((session) => (
                    <option key={session.id} value={session.id}>
                      {session.label}
                    </option>
                  ))}
                </SelectField>
              ) : null}
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-sm font-medium text-fg">Quem entra</legend>
                {(Object.keys(callAccessModeLabels) as CallAccessMode[]).map((key) => (
                  <label key={key} className="flex min-h-11 items-start gap-2 text-sm">
                    <input
                      type="radio"
                      name="call-mode"
                      checked={mode === key}
                      onChange={() => setMode(key)}
                      className="mt-1"
                    />
                    <span>
                      <span className="font-medium text-fg">{callAccessModeLabels[key].name}</span>
                      {key === 'lobby' ? (
                        <span className="ml-2 text-xs text-fg-accent">Mais segura</span>
                      ) : null}
                      <span className="block text-xs text-fg-muted">
                        {callAccessModeLabels[key].hint}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>
              {campaigns.length === 0 ? (
                <p className="text-xs text-fg-muted">
                  A call fica dentro de uma campanha: crie ou entre numa campanha primeiro.
                </p>
              ) : !campaignId ? (
                <p className="text-xs text-fg-muted">Escolha a campanha para poder criar a sala.</p>
              ) : null}
              <Button
                loading={busy === 'create'}
                disabled={!campaignId}
                onClick={() => void create()}
              >
                Criar sala
              </Button>
            </div>
          )}
        </Card>
        <Card>
          <CardHeader
            icon={<DoorOpen className="h-5 w-5" aria-hidden="true" />}
            title="Entrar numa sala"
            description="Cole o código (ex.: RUNA-4821) ou o link que receberam."
          />
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void join();
            }}
          >
            <TextField
              id="call-code"
              label="Código ou link"
              value={code}
              maxLength={200}
              placeholder="RUNA-4821"
              onChange={(event) => setCode(event.target.value)}
            />
            <Button
              type="submit"
              variant="secondary"
              loading={busy === 'join'}
              disabled={!code.trim()}
            >
              Entrar
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
