'use client';

import { updateCreatureGmData } from '@codexveil/database';
import {
  cyberpunkStatBlockSchema,
  type CyberpunkStatBlock,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { TextareaField, TextField } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useDraftState } from '@/lib/use-draft-state';

type NumberKey = 'hp' | 'spBody' | 'spHead' | 'ref' | 'move' | 'body' | 'evasion';
const NUMBERS: { key: NumberKey; label: string; max: number }[] = [
  { key: 'hp', label: 'PV', max: 9999 },
  { key: 'spBody', label: 'SP corpo', max: 40 },
  { key: 'spHead', label: 'SP cabeça', max: 40 },
  { key: 'ref', label: 'REF', max: 20 },
  { key: 'move', label: 'MOVE', max: 40 },
  { key: 'body', label: 'CORPO', max: 20 },
  { key: 'evasion', label: 'Evasão (base)', max: 40 },
];
const TEXTS = [
  { key: 'skills', label: 'Perícias' },
  { key: 'gear', label: 'Equipamento e cyberware' },
  { key: 'notes', label: 'Anotações' },
] as const;

/** Ficha do inimigo; `only` limita às partes que o mestre revelou aos jogadores. */
export function CyberpunkEnemyView({
  name,
  stats,
  only,
}: {
  name: string;
  stats: CyberpunkStatBlock;
  only?: ReadonlySet<string>;
}) {
  const shows = (key: string) => !only || only.has(key);
  const numbers = NUMBERS.filter((item) => shows(item.key));
  return (
    <Card ornate>
      <CardHeader title={name} description={shows('kind') ? stats.kind : undefined} />
      {numbers.length ? (
        <dl className="grid grid-cols-3 gap-2 text-center sm:grid-cols-7">
          {numbers.map((item) => (
            <div key={item.key} className="rounded-md border border-line bg-sunken p-2">
              <dt className="text-xs text-fg-muted">{item.label}</dt>
              <dd className="tabular text-lg text-fg">{stats[item.key]}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {shows('attacks') && stats.attacks.length ? (
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {stats.attacks.map((attack, index) => (
            <li key={index} className="rounded-md border border-line p-2">
              <p className="font-medium text-fg">
                {attack.name}: 1d10 + {attack.bonus}
                {attack.damage ? ` · ${attack.damage}` : ''}
              </p>
              {attack.notes ? <p className="text-fg-secondary">{attack.notes}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {TEXTS.map((item) =>
        shows(item.key) && stats[item.key] ? (
          <p key={item.key} className="mt-3 whitespace-pre-wrap text-sm text-fg-secondary">
            <span className="font-medium text-fg">{item.label}: </span>
            {stats[item.key]}
          </p>
        ) : null,
      )}
    </Card>
  );
}

export function CyberpunkEnemyEditor({
  creatureId,
  stats: initial,
  gm,
}: {
  creatureId: string;
  stats: CyberpunkStatBlock;
  gm: { notes: string; secrets: string };
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [stats, setStats, clearDraft, draftRestored] = useDraftState(
    `criatura:${creatureId}:cyberpunk-red`,
    initial,
  );
  const [busy, setBusy] = useState(false);
  const setAttack = (index: number, patch: Partial<CyberpunkStatBlock['attacks'][number]>) =>
    setStats({
      ...stats,
      attacks: stats.attacks.map((item, position) =>
        position === index ? { ...item, ...patch } : item,
      ),
    });
  const save = async () => {
    const parsed = cyberpunkStatBlockSchema.safeParse(stats);
    if (!parsed.success) {
      toast({
        tone: 'danger',
        title: 'Dados inválidos',
        description: parsed.error.issues[0]?.message ?? '',
      });
      return;
    }
    setBusy(true);
    try {
      await updateCreatureGmData(getSupabaseBrowserClient(), creatureId, {
        stats: parsed.data,
        notes: gm.notes,
        secrets: gm.secrets,
      });
      clearDraft();
      toast({ tone: 'success', title: 'Ficha do inimigo salva.' });
      router.refresh();
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'Não foi possível salvar',
        description: failureMessage(error, 'Tente de novo.'),
      });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <CardHeader
        title="Editar inimigo"
        description="PV e iniciativa (REF) entram no combate; o resto fica à mão durante a cena."
      />
      {draftRestored ? (
        <p className="mb-3 rounded-md border border-arcane-400/40 bg-arcane-900/30 px-3 py-2 text-sm text-fg-secondary">
          Recuperamos o que você tinha preenchido e ainda não salvou. Confira e salve.
        </p>
      ) : null}
      <div className="flex flex-col gap-4">
        <TextField
          id="cp-enemy-kind"
          label="Tipo"
          value={stats.kind}
          maxLength={160}
          onChange={(event) => setStats({ ...stats, kind: event.target.value })}
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {NUMBERS.map((item) => (
            <TextField
              key={item.key}
              id={`cp-enemy-${item.key}`}
              label={item.label}
              type="number"
              min={0}
              max={item.max}
              value={String(stats[item.key])}
              onChange={(event) =>
                setStats({
                  ...stats,
                  [item.key]: Math.min(
                    item.max,
                    Math.max(0, Math.trunc(Number(event.target.value) || 0)),
                  ),
                })
              }
            />
          ))}
        </div>
        <p className="eyebrow">Ataques</p>
        {stats.attacks.map((attack, index) => (
          <div
            key={index}
            className="grid grid-cols-1 items-end gap-2 rounded-md border border-line p-3 sm:grid-cols-[1fr_6rem_7rem_auto]"
          >
            <TextField
              id={`cp-enemy-attack-${index}`}
              label="Nome"
              value={attack.name}
              maxLength={120}
              onChange={(event) => setAttack(index, { name: event.target.value })}
            />
            <TextField
              id={`cp-enemy-bonus-${index}`}
              label="Base"
              type="number"
              value={String(attack.bonus)}
              onChange={(event) =>
                setAttack(index, { bonus: Math.trunc(Number(event.target.value) || 0) })
              }
            />
            <TextField
              id={`cp-enemy-damage-${index}`}
              label="Dano"
              placeholder="3d6"
              value={attack.damage}
              maxLength={40}
              onChange={(event) => setAttack(index, { damage: event.target.value })}
            />
            <Button
              size="icon"
              variant="ghost"
              aria-label={`Tirar ${attack.name}`}
              onClick={() =>
                setStats({
                  ...stats,
                  attacks: stats.attacks.filter((_, position) => position !== index),
                })
              }
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        ))}
        <Button
          size="sm"
          variant="ghost"
          className="self-start"
          disabled={stats.attacks.length >= 20}
          onClick={() =>
            setStats({
              ...stats,
              attacks: [
                ...stats.attacks,
                { name: 'Novo ataque', bonus: 10, damage: '2d6', notes: '' },
              ],
            })
          }
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Ataque
        </Button>
        {TEXTS.map((item) => (
          <TextareaField
            key={item.key}
            id={`cp-enemy-${item.key}`}
            label={item.label}
            rows={3}
            value={stats[item.key]}
            onChange={(event) => setStats({ ...stats, [item.key]: event.target.value })}
          />
        ))}
        <Button className="self-start" loading={busy} onClick={() => void save()}>
          Salvar inimigo
        </Button>
      </div>
    </Card>
  );
}
