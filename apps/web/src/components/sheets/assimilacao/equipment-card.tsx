'use client';

import {
  ASSIMILACAO_SCARCITY_LABELS,
  ASSIMILACAO_STARTING_PACKAGES,
  assimilacaoPackageItems,
  assimilacaoStartingEquipmentIssues,
  type AssimilacaoSheet,
} from '@codexveil/rpg-systems/assimilacao';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { SelectField, TextField } from '@/components/ui/field';

type Item = AssimilacaoSheet['equipment']['items'][number];
const ORIGIN_LABELS: Record<Item['origin'], string> = {
  pacote: 'Pacote',
  inicial: 'Extra da criação',
  jogo: 'Obtido em jogo',
};

/**
 * Inventário do Infectado: pacote inicial (p. 90), itens com nível de Escassez (p. 94) e os
 * extras da criação conferidos contra o teto de Escassez da campanha.
 */
export function AssimilacaoEquipmentCard({
  sheet,
  editable,
  scarcityCap,
  onSave,
}: {
  sheet: AssimilacaoSheet;
  editable: boolean;
  /** Teto de Escassez da campanha; sem campanha, `null` (o aviso de teto não aparece). */
  scarcityCap: number | null;
  onSave: (next: AssimilacaoSheet) => void;
}) {
  const [draft, setDraft] = useState<Item>({
    name: '',
    scarcity: 1,
    artifact: false,
    origin: 'jogo',
    notes: '',
  });
  const equipment = sheet.equipment;
  const setItems = (items: Item[], packageId = equipment.package) =>
    onSave({ ...sheet, equipment: { package: packageId, items } });
  const issues = scarcityCap === null ? [] : assimilacaoStartingEquipmentIssues(sheet, scarcityCap);

  return (
    <Card>
      <CardHeader
        title="Equipamento"
        description={`Escassez: 0 Abundante a 6 Quase Extinto.${scarcityCap === null ? '' : ` Teto da campanha para os extras da criação: ${scarcityCap}.`} Vestuário, cantil e mochila não precisam ser anotados.`}
      />
      <div className="flex flex-col gap-4">
        <SelectField
          id="asrpg-package"
          label="Pacote inicial"
          hint="Trocar o pacote substitui os itens do pacote anterior."
          value={equipment.package}
          disabled={!editable}
          onChange={(event) =>
            setItems(
              [
                ...assimilacaoPackageItems(event.target.value),
                ...equipment.items.filter((item) => item.origin !== 'pacote'),
              ],
              event.target.value,
            )
          }
        >
          <option value="">—</option>
          {ASSIMILACAO_STARTING_PACKAGES.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.name}: {entry.items.join(', ')}
            </option>
          ))}
        </SelectField>

        {issues.length ? (
          <Alert tone="warning">
            <ul className="list-disc pl-4">
              {issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          </Alert>
        ) : null}

        {equipment.items.length === 0 ? (
          <p className="text-sm text-fg-muted">Nenhum item anotado.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {equipment.items.map((item, index) => (
              <li key={`${item.name}-${index}`} className="flex flex-wrap items-center gap-2 py-2">
                <span className="min-w-0 flex-1 text-sm text-fg">
                  {item.name}
                  {item.artifact ? (
                    <span className="ml-1 text-xs text-arcane-300">(Artefato)</span>
                  ) : null}
                  <span className="block text-xs text-fg-muted">{ORIGIN_LABELS[item.origin]}</span>
                </span>
                <select
                  aria-label={`Escassez de ${item.name}`}
                  className="rounded-md border border-line bg-sunken px-2 py-1 text-xs"
                  value={item.scarcity}
                  disabled={!editable}
                  onChange={(event) =>
                    setItems(
                      equipment.items.map((entry, position) =>
                        position === index
                          ? { ...entry, scarcity: Number(event.target.value) }
                          : entry,
                      ),
                    )
                  }
                >
                  {ASSIMILACAO_SCARCITY_LABELS.map((label, level) => (
                    <option key={label} value={level}>
                      {level} · {label}
                    </option>
                  ))}
                </select>
                {editable ? (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Remover ${item.name}`}
                    onClick={() =>
                      setItems(equipment.items.filter((_, position) => position !== index))
                    }
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {editable ? (
          <form
            className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto] sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              if (!draft.name.trim()) return;
              setItems([...equipment.items, { ...draft, name: draft.name.trim() }]);
              setDraft({ ...draft, name: '' });
            }}
          >
            <TextField
              id="asrpg-item-name"
              label="Novo item"
              maxLength={120}
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            />
            <SelectField
              id="asrpg-item-scarcity"
              label="Escassez"
              value={String(draft.scarcity)}
              onChange={(event) => setDraft({ ...draft, scarcity: Number(event.target.value) })}
            >
              {ASSIMILACAO_SCARCITY_LABELS.map((label, level) => (
                <option key={label} value={level}>
                  {level} · {label}
                </option>
              ))}
            </SelectField>
            <SelectField
              id="asrpg-item-origin"
              label="Origem"
              value={draft.origin}
              onChange={(event) =>
                setDraft({ ...draft, origin: event.target.value as Item['origin'] })
              }
            >
              <option value="inicial">Extra da criação</option>
              <option value="jogo">Obtido em jogo</option>
            </SelectField>
            <label className="flex items-center gap-2 pb-2 text-sm text-fg-secondary">
              <input
                type="checkbox"
                checked={draft.artifact}
                onChange={(event) => setDraft({ ...draft, artifact: event.target.checked })}
              />
              Artefato
            </label>
            <Button
              type="submit"
              variant="secondary"
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            >
              Adicionar
            </Button>
          </form>
        ) : null}
      </div>
    </Card>
  );
}
