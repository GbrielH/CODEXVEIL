'use client';

import {
  adjustCharacterResource,
  applyCharacterCondition,
  getCharacterSheetState,
  removeCharacterCondition,
  saveCharacterSheet,
  type PartyCharacter,
} from '@codexveil/database';
import { applyTrackOperation } from '@codexveil/domain';
import {
  conditionLabel,
  conditionsLeftAfter,
  findSystem,
  summarizeSheet,
} from '@codexveil/rpg-systems';
import { cyberpunkSheetSchema, quickHpChange } from '@codexveil/rpg-systems/cyberpunk-red';
import { Users } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { ColoredName } from '@/components/dice/campaign-colors';
import { HealthBar } from '@/components/characters/health-bar';
import { Portrait } from '@/components/characters/portrait';
import { Card, CardHeader } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { characterPath } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { ConditionApplier, ConditionChip } from './condition-applier';
import type { GmTableContext } from './gm-table';
import { HpQuickAdjust } from './hp-quick-adjust';
import { WoundLine } from './wound-line';
import { characterCombatState } from '@/lib/combat-state';

/** Estado resumido do grupo, com dano/cura e condições aplicáveis pelo mestre. */
export function PartyStatus({
  context,
  portraits,
  currentUserId,
}: {
  context: GmTableContext;
  portraits: Record<string, string>;
  currentUserId: string;
}) {
  const { party, setParty, fail, reload, canManage, systemId } = context;
  const { toast } = useToast();
  const conditions = findSystem(systemId)?.conditions ?? [];

  /** Cyberpunk: o golpe em quem já está mortalmente ferido (ou a cura) também muda a ficha. */
  const settleMortal = async (
    character: PartyCharacter,
    hpBefore: number,
    operation: 'damage' | 'heal',
    amount: number,
  ) => {
    if (systemId !== 'cyberpunk-red') return;
    const client = getSupabaseBrowserClient();
    const state = await getCharacterSheetState(client, character.id);
    const sheet = cyberpunkSheetSchema.safeParse(state?.sheet).data;
    const change = sheet ? quickHpChange(sheet, hpBefore, operation, amount) : null;
    if (!state || !change) return;
    await saveCharacterSheet(client, character.id, state.version, { sheet: change.sheet });
    if (change.injuryDue)
      toast({
        tone: 'warning',
        title: `${character.name} já estava mortalmente ferido`,
        description: `Teste de Morte com +1 de penalidade (já está na ficha). Falta a Lesão Crítica automática: +5 de dano e a lesão rolada na aba Jogo da ficha.`,
      });
  };

  const adjustHp = async (
    character: PartyCharacter,
    operation: 'damage' | 'heal',
    amount: number,
  ) => {
    const hp = character.resources.find((resource) => resource.display === 'health');
    if (!hp) return;
    // Retorno imediato; o valor definitivo vem do banco (operação atômica).
    setParty((current) =>
      current.map((entry) =>
        entry.id === character.id
          ? {
              ...entry,
              resources: entry.resources.map((resource) =>
                resource.id === hp.id
                  ? { ...resource, ...applyTrackOperation(resource, operation, amount) }
                  : resource,
              ),
            }
          : entry,
      ),
    );
    try {
      const saved = await adjustCharacterResource(
        getSupabaseBrowserClient(),
        hp.id,
        operation,
        amount,
      );
      setParty((current) =>
        current.map((entry) =>
          entry.id === character.id
            ? {
                ...entry,
                resources: entry.resources.map((resource) =>
                  resource.id === saved.id ? saved : resource,
                ),
              }
            : entry,
        ),
      );
      await settleMortal(character, hp.current, operation, amount);
    } catch (error) {
      fail(`${character.name}: vida não alterada`, error);
    }
  };

  const addCondition = async (character: PartyCharacter, key: string, rounds: number | null) => {
    // Condições graduais (Exaustão) sobem 1 nível a cada aplicação.
    const maxLevel = conditions.find((condition) => condition.key === key)?.maxLevel;
    const current = character.conditions.find((condition) => condition.key === key)?.level ?? 0;
    const level = maxLevel ? Math.min(current + 1, maxLevel) : null;
    try {
      await applyCharacterCondition(getSupabaseBrowserClient(), character.id, key, level, rounds);
      await reload();
    } catch (error) {
      fail(`${character.name}: condição não aplicada`, error);
    }
  };

  const removeCondition = async (character: PartyCharacter, conditionId: string) => {
    const removed = character.conditions.find((condition) => condition.id === conditionId);
    try {
      const client = getSupabaseBrowserClient();
      await removeCharacterCondition(client, conditionId);
      const remaining = character.conditions
        .filter((condition) => condition.id !== conditionId)
        .map((condition) => condition.key);
      // Ex.: quem deixa de estar Inconsciente continua Caído.
      for (const next of conditionsLeftAfter(systemId, removed ? [removed.key] : [], remaining)) {
        await applyCharacterCondition(client, character.id, next);
      }
      await reload();
    } catch (error) {
      fail(`${character.name}: condição não removida`, error);
    }
  };

  return (
    <Card>
      <CardHeader
        icon={<Users className="h-5 w-5" aria-hidden="true" />}
        title="Grupo"
        description="Vida e condições atualizadas em tempo real."
      />
      {party.length === 0 ? (
        <p className="text-sm text-fg-muted">Nenhum personagem vinculado à campanha.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {party.map((character) => {
            const hp = character.resources.find((resource) => resource.display === 'health');
            const summary = summarizeSheet(character.systemId, character.sheet);
            const wound = characterCombatState(character.systemId, character);
            return (
              <li key={character.id} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-start gap-3">
                  <Portrait
                    name={character.name}
                    url={
                      character.portraitPath ? (portraits[character.portraitPath] ?? null) : null
                    }
                    size="sm"
                  />
                  <div className="min-w-36 flex-1">
                    <Link
                      href={characterPath(character.id) as Route}
                      className="block font-medium break-words text-fg-accent underline-offset-4 hover:underline"
                    >
                      <ColoredName characterId={character.id}>{character.name}</ColoredName>
                    </Link>
                    <p className="text-xs break-words text-fg-muted">
                      {summary.subtitle} ·{' '}
                      {character.ownerId === currentUserId ? 'você' : character.ownerName}
                    </p>
                    {hp ? (
                      <HealthBar
                        current={hp.current}
                        max={hp.max}
                        temp={hp.temp}
                        className="mt-1.5"
                      />
                    ) : null}
                    {wound ? <WoundLine status={wound} /> : null}
                  </div>
                  {hp && canManage ? (
                    <HpQuickAdjust
                      label={character.name}
                      onApply={(operation, amount) => void adjustHp(character, operation, amount)}
                    />
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pl-15">
                  {character.conditions.map((condition) => (
                    <ConditionChip
                      key={condition.id}
                      systemId={systemId}
                      conditionKey={condition.key}
                      label={conditionLabel(systemId, condition.key, condition.level)}
                      rounds={condition.roundsRemaining}
                      onRemove={
                        canManage ? () => void removeCondition(character, condition.id) : undefined
                      }
                      removeLabel={`Remover ${conditionLabel(systemId, condition.key, condition.level)} de ${character.name}`}
                    />
                  ))}
                  {canManage && conditions.length > 0 ? (
                    <ConditionApplier
                      systemId={systemId}
                      targetName={character.name}
                      appliedKeys={character.conditions.map((condition) => condition.key)}
                      onApply={(key, rounds) => addCondition(character, key, rounds)}
                    />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
