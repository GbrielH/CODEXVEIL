import { sessionLabel } from '@codexveil/domain';
import { callsEnabled } from '@/lib/env';
import { listSessionTranscript } from '@codexveil/database';
import { SessionTranscript } from '@/components/call/session-transcript';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SessionCoverEditor } from '@/components/sessions/session-cover-editor';
import { SessionEditor } from '@/components/sessions/session-editor';
import { ForbiddenState } from '@/components/ui/states';
import { boardPath, sessionPath } from '@/lib/routes';
import { loadSessionEditor } from '@/lib/session-editor-data';
import { loadSessionOrNotFound } from '@/lib/sessions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Editor de roteiro' };

/**
 * Editor do roteiro da sessão (blocos que o mestre libera na mesa) e a transcrição da Call. O
 * Quadro tem tela própria (`/quadro`), com este mesmo editor num painel ao lado.
 */
export default async function SessionEditorPage({
  params,
  searchParams,
}: PageProps<'/campanhas/[campaignId]/sessoes/[sessionId]/editar'>) {
  const [{ campaignId, sessionId }, query] = await Promise.all([params, searchParams]);
  const { campaign, session } = await loadSessionOrNotFound(campaignId, sessionId);
  // Endereço antigo do quadro, que hoje tem tela própria.
  if (query.aba === 'quadro')
    redirect(
      boardPath(campaign.id, {
        s: session.id,
        ...(typeof query.quadro === 'string' ? { quadro: query.quadro } : {}),
        ...(typeof query.cartao === 'string' ? { cartao: query.cartao } : {}),
      }) as Route,
    );

  if (campaign.role !== 'gm' || campaign.status !== 'active') {
    return (
      <ForbiddenState
        description={
          campaign.status !== 'active'
            ? 'A campanha está arquivada: roteiros ficam disponíveis apenas para leitura.'
            : 'Somente mestres editam roteiros.'
        }
      />
    );
  }

  const editorPath = `${sessionPath(campaign.id, session.id)}/editar`;
  const onTranscript = callsEnabled() && query.aba === 'transcricao';
  const tabClass =
    'rounded-full border border-line px-4 py-1.5 text-sm text-fg-secondary hover:bg-hover aria-[current=page]:border-fg-brand aria-[current=page]:bg-hover aria-[current=page]:text-fg';
  const tabs = (
    <nav className="flex flex-wrap items-center gap-2" aria-label="Editor da sessão">
      <Link
        href={editorPath as Route}
        aria-current={onTranscript ? undefined : 'page'}
        className={tabClass}
      >
        Roteiro
      </Link>
      <Link href={boardPath(campaign.id, { s: session.id }) as Route} className={tabClass}>
        Quadro
      </Link>
      {callsEnabled() ? (
        <Link
          href={`${editorPath}?aba=transcricao` as Route}
          aria-current={onTranscript ? 'page' : undefined}
          className={tabClass}
        >
          Transcrição
        </Link>
      ) : null}
    </nav>
  );
  const back = (
    <Link
      href={sessionPath(campaign.id, session.id) as Route}
      className="text-sm text-fg-muted hover:text-fg"
    >
      ← Ver {sessionLabel(session).toLowerCase()} em modo leitura
    </Link>
  );

  const supabase = await createSupabaseServerClient();

  if (onTranscript) {
    const segments = await listSessionTranscript(supabase, session.id).catch(() => []);
    return (
      <div className="flex flex-col gap-4">
        {back}
        {tabs}
        <SessionTranscript
          segments={segments}
          header={{
            campaign: campaign.name,
            session: `${sessionLabel(session)}: ${session.title}`,
            title: session.title,
          }}
        />
      </div>
    );
  }

  const editor = await loadSessionEditor(supabase, campaign.id, session);

  return (
    <div className="flex flex-col gap-5">
      {back}
      {tabs}
      <SessionCoverEditor
        campaignId={campaign.id}
        sessionId={session.id}
        coverPath={session.coverPath}
        coverUrl={editor.coverUrl}
      />
      <SessionEditor {...editor.props} />
    </div>
  );
}
