'use client';

import {
  listBodyTransfers,
  listCampaignCharacters,
  listCampaignNpcSheets,
  type BodyTransfer,
} from '@codexveil/database';
import {
  CP_BODY_STATS,
  CP_BODY_SWAP_EMPTY,
  CP_BODY_SWAP_HELP,
  CP_BODY_SWAP_NO_PLAYER,
  CP_BODY_SWAP_OUTSIDE,
  computeCyberpunkDerived,
  cpStatLabels,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { UserRoundCog, Undo2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { SelectField, TextField } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/use-confirm';
import { applyBodySwap, planBodySwap, undoBodySwap } from '@codexveil/database/body-swap';
import { failureMessage } from '@/lib/client-errors';
import { formatDateTime } from '@/lib/format';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

interface Option {
  id: string;
  name: string;
}

/** A entrada fica visível mesmo com o controle fechado. */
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
  const id = useId();
  if (!isGm) return null;
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg">Trocar de corpo</h2>
        {campaignId ? (
          <Button
            size="sm"
            variant="secondary"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? 'Fechar troca de corpo' : 'Abrir troca de corpo'}
          </Button>
        ) : null}
      </div>
      <p className="text-sm text-fg-secondary">{CP_BODY_SWAP_HELP}</p>
      {campaignId ? (
        <div id={id} hidden={!open}>
          {open ? children : null}
        </div>
      ) : (
        <p className="text-sm text-fg-muted">{CP_BODY_SWAP_OUTSIDE}</p>
      )}
    </section>
  );
}

export function CampaignBodySwap({
  campaignId,
  party,
  active,
}: {
  campaignId: string;
  party: Option[];
  active: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const [selected, setSelected] = useState('');
  const character = party.find((person) => person.id === selected);
  return (
    <BodySwapEntry isGm campaignId={campaignId}>
      {!active ? (
        <p>Campanha arquivada. Reabra a campanha nas configurações para trocar de corpo.</p>
      ) : !party.length ? (
        <p>{CP_BODY_SWAP_NO_PLAYER}</p>
      ) : (
        <div className="flex min-w-0 flex-col gap-4">
          <SelectField
            id={id}
            label="Personagem do jogador"
            value={character?.id ?? ''}
            onChange={(event) => setSelected(event.currentTarget.value)}
          >
            <option value="">Escolha quem vai trocar de corpo</option>
            {party.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </SelectField>
          {character ? (
            <BodySwapCard
              key={character.id}
              campaignId={campaignId}
              character={character}
              isBody={false}
              onDone={() => {
                router.refresh();
                return Promise.resolve();
              }}
            />
          ) : null}
        </div>
      )}
    </BodySwapEntry>
  );
}

/**
 * Transferência de corpo, só para o mestre. Na ficha do jogador, ele escolhe o corpo; na ficha da
 * Biblioteca (`isBody`), escolhe quem vai para dentro dela. O jogador continua com a ficha dele.
 */
export function BodySwapCard({
  campaignId,
  character,
  isBody,
  onDone,
}: {
  campaignId: string;
  character: { id: string; name: string };
  isBody: boolean;
  onDone: () => Promise<void>;
}) {
  const id = useId();
  const { toast } = useToast();
  const [confirm, dialog] = useConfirm();
  const [options, setOptions] = useState<Option[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [history, setHistory] = useState<BodyTransfer[]>([]);
  const [chosen, setChosen] = useState('');
  const [bonus, setBonus] = useState(0);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const client = getSupabaseBrowserClient();
    const [people, past] = await Promise.all([
      isBody
        ? listCampaignCharacters(client, campaignId)
        : listCampaignNpcSheets(client, campaignId),
      isBody ? Promise.resolve([]) : listBodyTransfers(client, character.id),
    ]);
    setOptions(people.map(({ id: personId, name }) => ({ id: personId, name })));
    setHistory(past);
    setLoadFailed(false);
  }, [campaignId, character.id, isBody]);
  const retry = useCallback(() => {
    setLoadFailed(false);
    setOptions(null);
    setChosen('');
    void load().catch(() => setLoadFailed(true));
  }, [load]);
  useEffect(() => {
    const timer = window.setTimeout(retry, 0);
    return () => window.clearTimeout(timer);
  }, [retry]);

  const run = async (work: () => Promise<string | null>) => {
    setBusy(true);
    try {
      const done = await work();
      if (!done) return;
      toast({ tone: 'success', title: done });
      await Promise.all([load(), onDone()]).catch(() => {
        setLoadFailed(true);
        toast({
          tone: 'warning',
          title: 'Troca concluída. Atualize a ficha para conferir o resultado.',
        });
      });
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'O corpo não mudou',
        description: failureMessage(error, 'Tente novamente.'),
      });
    } finally {
      setBusy(false);
    }
  };
  const userId = async () =>
    (await getSupabaseBrowserClient().auth.getSession()).data.session?.user.id ?? '';

  const swap = () =>
    run(async () => {
      const client = getSupabaseBrowserClient();
      const plan = await planBodySwap(client, await userId(), {
        characterId: isBody ? chosen : character.id,
        bodyId: isBody ? character.id : chosen,
        humanityBonus: bonus,
      });
      const { player, body } = plan;
      const before = computeCyberpunkDerived(player.sheet);
      const after = computeCyberpunkDerived(plan.sheet);
      const ok = await confirm({
        title: `Pôr ${player.character.name} no corpo de ${body.character.name}?`,
        description: (
          <div className="flex flex-col gap-2 text-sm">
            <p>
              A ficha continua sendo a de {player.character.name}: mente, perícias mentais e
              sociais, história, dinheiro, itens e veículos ficam. Muda isto:
            </p>
            <ul className="list-disc pl-5">
              {CP_BODY_STATS.map((stat) => (
                <li key={stat}>
                  {cpStatLabels[stat].name}: {player.sheet.stats[stat]} → {plan.sheet.stats[stat]}
                </li>
              ))}
              <li>
                Pontos de Vida: {player.hp?.current ?? before.maxHp}/{before.maxHp} →{' '}
                {plan.hp.current}/{plan.hp.max}
              </li>
              <li>
                Humanidade: {before.humanity}/{before.humanityMax} → {after.humanity}/
                {after.humanityMax}
              </li>
              <li>
                Cromo: {player.sheet.cyberware.length} peça(s) → {plan.sheet.cyberware.length}
              </li>
              <li>
                Armadura: {plan.sheet.armor.body?.name ?? 'nada no corpo'} ·{' '}
                {plan.sheet.armor.head?.name ?? 'nada na cabeça'}
              </li>
            </ul>
            <p className="text-fg-muted">
              O corpo antigo fica guardado e você pode desfazer nesta mesma tela.
            </p>
          </div>
        ),
        confirmLabel: 'Transferir o corpo',
      });
      if (!ok) return null;
      await applyBodySwap(client, plan);
      setChosen('');
      return `${player.character.name} está no corpo de ${body.character.name}.`;
    });

  const undo = (last: BodyTransfer) =>
    run(async () => {
      const ok = await confirm({
        title: 'Voltar ao corpo de antes?',
        description: `${character.name} sai do corpo de ${last.bodyName}. Voltam os atributos físicos, a armadura e o cromo de antes; o que foi instalado no outro corpo fica nele.`,
        confirmLabel: 'Desfazer a transferência',
      });
      if (!ok) return null;
      await undoBodySwap(getSupabaseBrowserClient(), await userId(), character.id);
      return `${character.name} voltou ao próprio corpo.`;
    });

  const last = history.find((item) => !item.revertedAt);
  return (
    <Card>
      {dialog}
      <CardHeader
        title={isBody ? 'Usar como corpo de um jogador' : `Escolher o corpo de ${character.name}`}
        description={
          isBody
            ? 'Escolha o personagem. Esta ficha continua na Biblioteca.'
            : 'Escolha uma ficha completa da Biblioteca e confira as mudanças antes de confirmar.'
        }
      />
      {loadFailed ? (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p>Não foi possível carregar as fichas e o histórico.</p>
          <Button size="sm" variant="secondary" onClick={retry}>
            Tentar novamente
          </Button>
        </div>
      ) : options?.length === 0 ? (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-fg-muted">
            {isBody ? CP_BODY_SWAP_NO_PLAYER : CP_BODY_SWAP_EMPTY}
          </p>
          <Button size="sm" variant="secondary" onClick={retry}>
            Atualizar lista
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-end gap-3">
          <SelectField
            id={`${id}-quem`}
            label={isBody ? 'Quem vai para este corpo' : 'Corpo (ficha da Biblioteca)'}
            value={chosen}
            disabled={busy || !options}
            onChange={(event) => setChosen(event.target.value)}
          >
            <option value="">{options ? 'Escolha' : 'Carregando…'}</option>
            {options?.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </SelectField>
          <TextField
            id={`${id}-limite`}
            label="Humanidade extra no limite"
            type="number"
            min={0}
            max={100}
            value={bonus}
            disabled={busy}
            onChange={(event) =>
              setBonus(Math.min(100, Math.max(0, Math.trunc(Number(event.target.value) || 0))))
            }
          />
          <Button
            disabled={!chosen || busy}
            loading={busy}
            icon={<UserRoundCog className="h-4 w-4" aria-hidden="true" />}
            onClick={() => void swap()}
          >
            Ver e transferir
          </Button>
        </div>
      )}
      {history.length ? (
        <ul className="mt-4 flex flex-col gap-2" aria-label="Transferências de corpo">
          {history.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center gap-2 rounded-md border border-line px-3 py-2 text-sm"
            >
              <span className="text-fg">{item.bodyName}</span>
              <span className="text-xs text-fg-muted">{formatDateTime(item.appliedAt)}</span>
              {item.revertedAt ? (
                <Badge tone="neutral">Desfeita em {formatDateTime(item.revertedAt)}</Badge>
              ) : (
                <Badge tone="info">Em vigor</Badge>
              )}
              {item === last ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto"
                  disabled={busy}
                  icon={<Undo2 className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => void undo(item)}
                >
                  Desfazer
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}
