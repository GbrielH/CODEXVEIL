'use client';

import {
  cpIpAmount,
  cpPendingIpLabel,
  getCpIpState,
  undoCpIp,
  type CpIpState,
} from '@codexveil/database';
import { useEffect, useState } from 'react';
import { CpImprovement } from '@/components/gm/cp-improvement';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import type { CpSheetApi } from './api';

export function useCpProgress(characterId: string | null, sheet?: CpSheetApi['sheet']) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    id: string;
    revision: number;
    sheet: CpSheetApi['sheet'] | undefined;
    state: CpIpState | null;
    error: string;
  } | null>(null);

  useEffect(() => {
    if (!characterId) return;
    let active = true;
    const request = { id: characterId, revision, sheet };
    getCpIpState(getSupabaseBrowserClient(), characterId)
      .then((state) => {
        if (active) setResult({ ...request, state, error: '' });
      })
      .catch((error: unknown) => {
        if (active) {
          setResult({
            ...request,
            state: null,
            error: failureMessage(error, 'Não foi possível consultar os PM.'),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [characterId, revision, sheet]);

  const current =
    result?.id === characterId && result.revision === revision && result.sheet === sheet
      ? result
      : null;
  const state = current?.state ?? null;
  const error = current?.error ?? '';
  const loading = Boolean(characterId && !current);
  return {
    state,
    error,
    loading,
    blocked: Boolean(characterId && (loading || error || !state || state.pending.length)),
    reload: () => setRevision((value) => value + 1),
  };
}

type Progress = ReturnType<typeof useCpProgress>;

export function CpProgressPanel({ progress, api }: { progress: Progress; api?: CpSheetApi }) {
  const { state, loading, error, reload } = progress;
  const { toast } = useToast();
  const [awarding, setAwarding] = useState(false);

  if (loading) return <p role="status">Consultando os PM…</p>;
  if (error || (!state && !api)) {
    return (
      <Alert tone="warning">
        {error || 'Não foi possível consultar as pendências desta ficha.'}
        <Button variant="secondary" onClick={reload}>
          Tentar de novo
        </Button>
      </Alert>
    );
  }
  if (!state) return null;

  const undo = async (slot: string) => {
    try {
      await undoCpIp(getSupabaseBrowserClient(), state, slot);
    } catch (cause) {
      toast({
        tone: 'danger',
        title: failureMessage(cause, 'Não foi possível desfazer. Confira a ficha.'),
      });
      reload();
      return;
    }
    try {
      if (api) await api.refresh();
      toast({ tone: 'success', title: 'Aumento desfeito. Seus PM continuam iguais.' });
    } catch {
      toast({
        tone: 'warning',
        title: 'Aumento desfeito. Atualize a ficha para conferir o resultado.',
      });
    } finally {
      reload();
    }
  };

  const undoButton = (slot: string, description: string) => (
    <ConfirmDialog
      key={`${state.version}-${slot}`}
      trigger={(open) => (
        <Button variant="secondary" disabled={api?.busy || !state.canUndo} onClick={open}>
          {slot === '*' ? 'Desfazer tudo' : 'Desfazer'}
        </Button>
      )}
      title={slot === '*' ? 'Desfazer todos os aumentos sem PM?' : 'Desfazer este aumento?'}
      description={`${description} O saldo de PM não muda.`}
      confirmLabel={slot === '*' ? 'Desfazer tudo' : 'Desfazer'}
      onConfirm={() => undo(slot)}
    />
  );

  const campaignId = state.awardCampaignId;
  return (
    <>
      {api && campaignId ? (
        <div className="space-y-3">
          <Button disabled={api.busy} onClick={() => setAwarding((value) => !value)}>
            {awarding ? 'Fechar concessão' : 'Conceder PM'}
          </Button>
          {awarding ? (
            <CpImprovement
              key={state.characterId}
              campaignId={campaignId}
              characterId={state.characterId}
              canManage
              onSaved={async () => {
                await api.refresh();
                reload();
              }}
            />
          ) : null}
        </div>
      ) : null}
      {state.pending.length ? (
        <Card>
          <CardHeader
            title="Aumentos sem PM"
            description="Desfaça estes aumentos antes de entrar numa campanha. Seus PM ficam iguais."
          />
          <ul className="space-y-3">
            {state.pending.map((item) => (
              <li key={item.slot} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 break-words">
                  <strong>{cpPendingIpLabel(item)}</strong>
                  <p className="text-sm text-fg-muted">
                    {item.remove ? 'Ao desfazer, sai da ficha.' : `Volta para ${item.before}.`}
                  </p>
                </div>
                {undoButton(
                  item.slot,
                  `${cpPendingIpLabel(item)}. ${
                    item.remove ? 'O item será removido.' : `Volta para ${item.before}.`
                  }`,
                )}
              </li>
            ))}
          </ul>
          <div className="mt-3">
            {undoButton('*', 'Os níveis anteriores voltam e os itens novos saem da ficha.')}
          </div>
        </Card>
      ) : null}
      {api ? (
        <Card>
          <CardHeader title="Histórico de PM" />
          <Button variant="secondary" disabled={api.busy} onClick={reload}>
            Atualizar histórico
          </Button>
          {state.history.length ? (
            <ul className="mt-3 max-h-80 space-y-3 overflow-auto text-sm">
              {state.history.map((entry) => (
                <li key={entry.id} className="break-words border-b border-border pb-2">
                  <strong>{cpIpAmount(entry.amount)}</strong> · {entry.reason}
                  <p className="text-fg-muted">
                    {new Date(entry.at).toLocaleString('pt-BR')} · Saldo de {entry.balance} PM
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-fg-muted">Ainda não houve ganhos ou gastos de PM.</p>
          )}
        </Card>
      ) : null}
    </>
  );
}
