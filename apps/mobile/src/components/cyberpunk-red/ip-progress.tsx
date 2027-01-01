import {
  cpIpAmount,
  cpPendingIpLabel,
  getCpIpState,
  undoCpIp,
  type CpIpState,
} from '@codexveil/database';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { CpAwardForm } from '@/components/game/cp-improvement';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { AppText } from '@/components/ui/primitives';
import { Notice } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { spacing } from '@/lib/theme';
import { NeonCard, type CpMobileApi } from './ui';

export function useCpProgress(characterId: string | null, sheet?: CpMobileApi['sheet']) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    id: string;
    revision: number;
    sheet: CpMobileApi['sheet'] | undefined;
    state: CpIpState | null;
    error: string;
  } | null>(null);

  useEffect(() => {
    if (!characterId) return;
    let active = true;
    const request = { id: characterId, revision, sheet };
    getCpIpState(getSupabase(), characterId)
      .then((state) => {
        if (active) setResult({ ...request, state, error: '' });
      })
      .catch((error: unknown) => {
        if (active) setResult({ ...request, state: null, error: failureMessage(error) });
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

export function CpProgressPanel({ progress, api }: { progress: Progress; api?: CpMobileApi }) {
  const { state, loading, error, reload } = progress;
  const [awarding, setAwarding] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const confirm = useConfirm();
  const toast = useToast();

  if (loading) return <AppText>Consultando os PM…</AppText>;
  if (error || (!state && !api)) {
    return (
      <Notice
        tone="warning"
        message={error || 'Não foi possível consultar as pendências desta ficha.'}
        action={<Button compact label="Tentar de novo" onPress={reload} />}
      />
    );
  }
  if (!state) return null;

  const undo = async (slot: string, description: string) => {
    if (lock.current || !state.canUndo) return;
    lock.current = true;
    try {
      const ok = await confirm({
        title: slot === '*' ? 'Desfazer todos os aumentos sem PM?' : 'Desfazer este aumento?',
        message: `${description} O saldo de PM não muda.`,
        confirmLabel: slot === '*' ? 'Desfazer tudo' : 'Desfazer',
      });
      if (!ok) return;
      setBusy(true);
      try {
        await undoCpIp(getSupabase(), state, slot);
      } catch (cause) {
        toast({ tone: 'danger', title: failureMessage(cause) });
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
    } finally {
      setBusy(false);
      lock.current = false;
    }
  };

  const campaignId = state.awardCampaignId;
  return (
    <>
      {api && campaignId ? (
        <>
          <Button
            label={awarding ? 'Fechar concessão' : 'Conceder PM'}
            disabled={api.busy}
            onPress={() => setAwarding((value) => !value)}
          />
          {awarding ? (
            <CpAwardForm
              key={state.characterId}
              campaignId={campaignId}
              characterId={state.characterId}
              canManage
              refresh={async () => {
                await api.refresh();
                reload();
              }}
            />
          ) : null}
        </>
      ) : null}
      {state.pending.length ? (
        <NeonCard
          title="Aumentos sem PM"
          description="Desfaça estes aumentos antes de entrar numa campanha. Seus PM ficam iguais."
        >
          {state.pending.map((item) => (
            <View key={item.slot} style={{ gap: spacing[1] }}>
              <AppText>{cpPendingIpLabel(item)}</AppText>
              <AppText variant="muted">
                {item.remove ? 'Ao desfazer, sai da ficha.' : `Volta para ${item.before}.`}
              </AppText>
              <Button
                compact
                variant="secondary"
                label="Desfazer"
                disabled={busy || api?.busy || !state.canUndo}
                onPress={() =>
                  void undo(
                    item.slot,
                    `${cpPendingIpLabel(item)}. ${
                      item.remove ? 'O item será removido.' : `Volta para ${item.before}.`
                    }`,
                  )
                }
              />
            </View>
          ))}
          <Button
            variant="secondary"
            label="Desfazer tudo"
            disabled={busy || api?.busy || !state.canUndo}
            onPress={() =>
              void undo('*', 'Os níveis anteriores voltam e os itens novos saem da ficha.')
            }
          />
        </NeonCard>
      ) : null}
      {api ? (
        <NeonCard title="Histórico de PM">
          <Button
            compact
            variant="secondary"
            label="Atualizar histórico"
            disabled={api.busy}
            onPress={reload}
          />
          {state.history.map((entry) => (
            <View key={entry.id} style={{ gap: spacing[1] }}>
              <AppText>
                {cpIpAmount(entry.amount)} · {entry.reason}
              </AppText>
              <AppText variant="muted">
                {new Date(entry.at).toLocaleString('pt-BR')} · Saldo de {entry.balance} PM
              </AppText>
            </View>
          ))}
          {!state.history.length ? (
            <AppText variant="muted">Ainda não houve ganhos ou gastos de PM.</AppText>
          ) : null}
        </NeonCard>
      ) : null}
    </>
  );
}
