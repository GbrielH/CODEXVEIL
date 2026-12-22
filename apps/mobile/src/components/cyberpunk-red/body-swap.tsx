import { listBodyTransfers, listCampaignNpcSheets, type BodyTransfer } from '@codexveil/database';
import { applyBodySwap, planBodySwap, undoBodySwap } from '@codexveil/database/body-swap';
import {
  CP_BODY_STATS,
  computeCyberpunkDerived,
  cpStatLabels,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useCallback, useEffect, useState } from 'react';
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
export function BodySwapCard({ api, campaignId }: { api: CpMobileApi; campaignId: string }) {
  const { characterId, name, busy } = api;
  const userId = useUserId();
  const confirm = useConfirm();
  const [bodies, setBodies] = useState<{ id: string; name: string }[] | null>(null);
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
  };
  useEffect(() => {
    let current = true;
    read().then(
      (found) => {
        if (current) show(found);
      },
      () => {
        if (current) setBodies([]);
      },
    );
    return () => {
      current = false;
    };
  }, [read]);

  const run = (work: () => Promise<string | null>) =>
    api.run(async () => {
      try {
        // O que ainda está sendo gravado na ficha termina antes de o corpo mudar.
        await api.refresh();
        const done = await work();
        if (!done) return;
        api.notify('success', done);
        await Promise.all([read().then(show), api.refresh()]);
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
      title="Transferência de corpo"
      description="Põe este personagem no corpo de uma ficha completa da Biblioteca (o Receptáculo), sem criar ficha nova. Só o mestre vê."
    >
      {bodies?.length === 0 ? (
        <AppText variant="muted">
          Nenhuma ficha completa na Biblioteca. Crie o Receptáculo como NPC de ficha completa, no
          site.
        </AppText>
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
