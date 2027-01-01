import { listBodyTransfers, listCampaignNpcSheets, type BodyTransfer } from '@codexveil/database';
import { applyBodySwap, planBodySwap, undoBodySwap } from '@codexveil/database/body-swap';
import {
  CP_BODY_STATS,
  CP_BODY_SWAP_EMPTY,
  CP_BODY_SWAP_HELP,
  CP_BODY_SWAP_NO_PLAYER,
  CP_BODY_SWAP_OUTSIDE,
  computeCyberpunkDerived,
  cpStatLabels,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { PickerField } from '@/components/ui/picker';
import { AppText, Badge } from '@/components/ui/primitives';
import { failureMessage } from '@/lib/errors';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { Box, NeonCard, Stepper, type CpMobileApi } from './ui';

const when = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
});

/**
 * Transferência de corpo (igual ao site), só para o mestre, na ficha do jogador: escolhe o corpo,
 * confere o antes e depois, confirma e pode desfazer. A ficha continua sendo a do jogador.
 */
type SwapApi = Pick<CpMobileApi, 'name' | 'characterId' | 'busy' | 'run' | 'refresh' | 'notify'>;

export function BodySwapEntry({
  isGm,
  campaignId,
  children,
}: {
  isGm: boolean;
  campaignId: string | null;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (!isGm) return null;
  return (
    <NeonCard title="Trocar de corpo" description={CP_BODY_SWAP_HELP}>
      {campaignId ? (
        <>
          <Button
            compact
            variant="secondary"
            label={open ? 'Fechar troca de corpo' : 'Abrir troca de corpo'}
            onPress={() => setOpen((value) => !value)}
          />
          {open ? children : null}
        </>
      ) : (
        <AppText variant="muted">{CP_BODY_SWAP_OUTSIDE}</AppText>
      )}
    </NeonCard>
  );
}

export function CampaignBodySwap({
  campaignId,
  party,
  active,
  refresh,
}: {
  campaignId: string;
  party: readonly { id: string; name: string }[];
  active: boolean;
  refresh: () => Promise<void>;
}) {
  const toast = useToast();
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const character = party.find((person) => person.id === selected);
  return (
    <BodySwapEntry isGm campaignId={campaignId}>
      {!active ? (
        <AppText>Campanha arquivada. Reabra a campanha nas configurações do site.</AppText>
      ) : !party.length ? (
        <AppText>{CP_BODY_SWAP_NO_PLAYER}</AppText>
      ) : (
        <>
          <PickerField
            label="Personagem do jogador"
            value={character?.id ?? ''}
            placeholder="Escolha quem vai trocar de corpo"
            options={party.map((person) => ({ label: person.name, value: person.id }))}
            onChange={(value) => {
              if (!busy) setSelected(value);
            }}
          />
          {character ? (
            <BodySwapCard
              key={character.id}
              campaignId={campaignId}
              api={{
                characterId: character.id,
                name: character.name,
                busy,
                refresh,
                notify: (tone, title, description) =>
                  toast({ tone, title, ...(description ? { description } : {}) }),
                run: async (action) => {
                  if (busy) return;
                  setBusy(true);
                  try {
                    await action();
                  } finally {
                    setBusy(false);
                  }
                },
              }}
            />
          ) : null}
        </>
      )}
    </BodySwapEntry>
  );
}

export function BodySwapCard({ api, campaignId }: { api: SwapApi; campaignId: string }) {
  const { characterId, name, busy } = api;
  const userId = useUserId();
  const confirm = useConfirm();
  const [bodies, setBodies] = useState<{ id: string; name: string }[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    setChosen('');
    setBodies(null);
    setLoadFailed(false);
    setAttempt((value) => value + 1);
  };
  const [history, setHistory] = useState<BodyTransfer[]>([]);
  const [chosen, setChosen] = useState('');
  const [bonus, setBonus] = useState(0);

  const read = useCallback(
    () =>
      Promise.all([
        listCampaignNpcSheets(getSupabase(), campaignId),
        listBodyTransfers(getSupabase(), characterId),
      ]),
    [campaignId, characterId],
  );
  const show = ([sheets, past]: Awaited<ReturnType<typeof read>>) => {
    setBodies(sheets.map((sheet) => ({ id: sheet.id, name: sheet.name })));
    setHistory(past);
    setLoadFailed(false);
  };
  useEffect(() => {
    let current = true;
    read().then(
      (found) => {
        if (current) show(found);
      },
      () => {
        if (current) setLoadFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [read, attempt]);

  const run = (work: () => Promise<string | null>) =>
    api.run(async () => {
      try {
        // O que ainda está sendo gravado na ficha termina antes de o corpo mudar.
        await api.refresh();
        const done = await work();
        if (!done) return;
        api.notify('success', done);
        await Promise.all([read().then(show), api.refresh()]).catch(() => {
          setLoadFailed(true);
          api.notify('warning', 'Troca concluída. Atualize a ficha para conferir o resultado.');
        });
      } catch (error) {
        api.notify('warning', 'O corpo não mudou', failureMessage(error));
      }
    });

  const swap = () =>
    run(async () => {
      const plan = await planBodySwap(getSupabase(), userId, {
        characterId,
        bodyId: chosen,
        humanityBonus: bonus,
      });
      const { player, body } = plan;
      const before = computeCyberpunkDerived(player.sheet);
      const after = computeCyberpunkDerived(plan.sheet);
      const ok = await confirm({
        title: `Pôr ${name} no corpo de ${body.character.name}?`,
        message: [
          `A ficha continua sendo a de ${name}: mente, história, dinheiro, itens e veículos ficam. Muda isto:`,
          '',
          ...CP_BODY_STATS.map(
            (stat) =>
              `${cpStatLabels[stat].name}: ${player.sheet.stats[stat]} → ${plan.sheet.stats[stat]}`,
          ),
          `Pontos de Vida: ${player.hp?.current ?? before.maxHp}/${before.maxHp} → ${plan.hp.current}/${plan.hp.max}`,
          `Humanidade: ${before.humanity}/${before.humanityMax} → ${after.humanity}/${after.humanityMax}`,
          `Cromo: ${player.sheet.cyberware.length} peça(s) → ${plan.sheet.cyberware.length}`,
          `Armadura: ${plan.sheet.armor.body?.name ?? 'nada no corpo'} · ${plan.sheet.armor.head?.name ?? 'nada na cabeça'}`,
          '',
          'O corpo antigo fica guardado e você pode desfazer aqui mesmo.',
        ].join('\n'),
        confirmLabel: 'Transferir o corpo',
      });
      if (!ok) return null;
      await applyBodySwap(getSupabase(), plan);
      setChosen('');
      return `${name} está no corpo de ${body.character.name}.`;
    });

  const undo = (last: BodyTransfer) =>
    run(async () => {
      const ok = await confirm({
        title: 'Voltar ao corpo de antes?',
        message: `${name} sai do corpo de ${last.bodyName}. Voltam os atributos físicos, a armadura e o cromo de antes; o que foi instalado no outro corpo fica nele.`,
        confirmLabel: 'Desfazer a transferência',
      });
      if (!ok) return null;
      await undoBodySwap(getSupabase(), userId, characterId);
      return `${name} voltou ao próprio corpo.`;
    });

  const last = history.find((item) => !item.revertedAt);
  return (
    <NeonCard
      title={`Escolher o corpo de ${name}`}
      description="Escolha uma ficha completa da Biblioteca e confira as mudanças antes de confirmar."
    >
      {loadFailed ? (
        <>
          <AppText>Não foi possível carregar as fichas e o histórico.</AppText>
          <Button compact variant="secondary" label="Tentar novamente" onPress={retry} />
        </>
      ) : bodies?.length === 0 ? (
        <>
          <AppText variant="muted">{CP_BODY_SWAP_EMPTY}</AppText>
          <Button compact variant="secondary" label="Atualizar lista" onPress={retry} />
        </>
      ) : (
        <>
          <PickerField
            label="Corpo (ficha da Biblioteca)"
            placeholder={bodies ? 'Escolha' : 'Carregando…'}
            value={chosen}
            options={(bodies ?? []).map((body) => ({ value: body.id, label: body.name }))}
            onChange={setChosen}
          />
          <Stepper
            label="Humanidade extra no limite"
            value={bonus}
            max={100}
            disabled={busy}
            onChange={setBonus}
          />
          <Button
            compact
            label="Ver e transferir"
            disabled={!chosen || busy}
            onPress={() => void swap()}
          />
        </>
      )}
      {history.map((item) => (
        <Box key={item.id}>
          <AppText>{item.bodyName}</AppText>
          <AppText variant="small">{when.format(new Date(item.appliedAt))}</AppText>
          <Badge
            tone={item.revertedAt ? 'neutral' : 'brand'}
            label={
              item.revertedAt ? `Desfeita em ${when.format(new Date(item.revertedAt))}` : 'Em vigor'
            }
          />
          {item === last ? (
            <Button
              compact
              variant="secondary"
              label="Desfazer"
              disabled={busy}
              onPress={() => void undo(item)}
            />
          ) : null}
        </Box>
      ))}
    </NeonCard>
  );
}
