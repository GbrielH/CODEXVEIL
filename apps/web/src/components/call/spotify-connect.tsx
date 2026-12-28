'use client';

import { SPOTIFY_CONNECT_STEPS } from '@codexveil/domain';
import { Music } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { cx } from '@/lib/cx';
import {
  disconnectMusic,
  loadSpotifyState,
  musicNotice,
  type SpotifyState,
} from '@/lib/table-music';

/** Avisos do retorno do Spotify (`?spotify=`). */
const RETURN_NOTICE: Record<string, { tone: 'success' | 'warning'; title: string }> = {
  conectado: { tone: 'success', title: 'Spotify conectado.' },
  recusado: { tone: 'warning', title: 'O Spotify não foi conectado.' },
  desligado: { tone: 'warning', title: 'O Spotify ainda não está ligado neste site.' },
  erro: { tone: 'warning', title: 'O Spotify não confirmou a conexão. Tente de novo.' },
};

export const spotifyConnectHref = (returnTo: string) =>
  `/api/spotify/conectar?voltar=${encodeURIComponent(returnTo)}`;

/** Botão que leva ao Spotify (sai do site e volta para `returnTo`). */
export function SpotifyConnectLink({
  returnTo,
  className,
  children,
}: {
  returnTo: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={spotifyConnectHref(returnTo)}
      className={cx(
        'inline-flex min-h-11 w-fit items-center justify-center rounded-full bg-[#1ed760] px-4 text-sm font-semibold text-black hover:bg-[#3be477]',
        className,
      )}
    >
      {children}
    </a>
  );
}

/** Reserva que funciona sem conectar nada. */
export function MusicFallback() {
  return (
    <p className="text-sm text-fg-secondary">
      <strong className="text-fg">Sem o Spotify:</strong> quem usa um bot de música no Discord pode
      entrar no canal de voz e escrever{' '}
      <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-fg">m!p nome da música</code>.
      Toca para todos que estiverem no canal, sem conta Premium.
    </p>
  );
}

/**
 * Conexão da própria conta com o Spotify, para o Perfil e a Call. `returnTo` é a página em que a
 * pessoa está: é para lá que o Spotify devolve.
 */
export function SpotifyConnect({ returnTo, className }: { returnTo: string; className?: string }) {
  const { toast } = useToast();
  const [state, setState] = useState<SpotifyState | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setState(await loadSpotifyState());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const notice = RETURN_NOTICE[url.searchParams.get('spotify') ?? ''];
    if (!notice) return;
    url.searchParams.delete('spotify');
    window.history.replaceState(window.history.state, '', url);
    toast(notice);
  }, [toast]);

  const disconnect = async () => {
    setBusy(true);
    try {
      await disconnectMusic();
      await load();
      toast({ tone: 'success', title: 'Spotify desconectado. A conexão foi apagada daqui.' });
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'Não foi possível desconectar',
        description: failureMessage(cause, 'Tente novamente.'),
      });
    } finally {
      setBusy(false);
    }
  };

  const connected = state?.ligado === true && state.conectado;
  const expired = connected && state.status === 'reconectar';

  return (
    <Card className={className}>
      <CardHeader
        icon={<Music className="h-5 w-5" aria-hidden="true" />}
        title="Spotify da mesa"
        description="Durante a Call, a música que o mestre escolher toca também no seu Spotify."
        action={
          state === null ? null : (
            <Badge tone={!connected ? 'neutral' : expired ? 'warning' : 'success'}>
              {!state.ligado
                ? 'Ainda não ligado'
                : !connected
                  ? 'Desconectado'
                  : expired
                    ? 'Conectar de novo'
                    : 'Conectado'}
            </Badge>
          )
        }
      />
      <div className="flex flex-col gap-4">
        {failed ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-fg-secondary">
            <span className="flex-1 basis-48">Não deu para ver a sua conexão agora.</span>
            <Button variant="secondary" onClick={() => void load()}>
              Tentar de novo
            </Button>
          </div>
        ) : state === null ? (
          <div aria-busy="true">
            <span className="sr-only">Vendo a conexão com o Spotify…</span>
            <Skeleton className="h-11 w-full" />
          </div>
        ) : !state.ligado ? (
          <p className="text-sm text-fg-secondary">
            Este recurso ainda não foi ligado no site, então não há o que conectar agora. Quando
            quem cuida do site ligar, o botão aparece aqui.
          </p>
        ) : (
          <>
            {connected && state.status !== 'ok' && state.status !== 'nao_conectado' ? (
              <p role="status" className="text-sm text-amber-300">
                {musicNotice[state.status]}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-3">
              {!connected || expired ? (
                <SpotifyConnectLink returnTo={returnTo}>
                  {expired ? 'Conectar de novo' : 'Conectar Spotify Premium'}
                </SpotifyConnectLink>
              ) : null}
              {connected ? (
                <Button variant="ghost" loading={busy} onClick={() => void disconnect()}>
                  Desconectar
                </Button>
              ) : null}
            </div>
          </>
        )}
        {state?.ligado ? (
          <>
            <div className="flex flex-col gap-2 text-sm text-fg-secondary">
              <h3 className="font-sans text-sm font-semibold text-fg">Passo a passo</h3>
              <p>Cada pessoa da mesa conecta a própria conta, uma vez só.</p>
              <ol className="flex list-decimal flex-col gap-1.5 pl-5">
                {SPOTIFY_CONNECT_STEPS.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-fg-secondary">
              <li>A conexão vale por 180 dias. Depois, é só conectar de novo.</li>
              <li>
                O mestre vê apenas se falta você conectar. Ninguém vê a sua senha nem o que você
                ouve.
              </li>
            </ul>
            <p className="rounded-md border border-line bg-sunken p-3 text-sm text-fg-secondary">
              <strong className="text-fg">Pode mudar em 07/01/2027:</strong> as novas regras do
              Spotify proíbem uma fonte só tocar para vários ouvintes e juntar música com jogos.
              Aqui cada conta toca sozinha, mas o Spotify pode entender diferente e desligar o
              recurso.
            </p>
          </>
        ) : null}
        <MusicFallback />
      </div>
    </Card>
  );
}
