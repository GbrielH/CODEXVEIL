'use client';

import type { CharacterResource } from '@codexveil/database';
import type { TrackOperation } from '@codexveil/domain';
import type {
  CpBook,
  CpDerived,
  CpRoller,
  CpSheetTab,
  CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState, type ReactNode } from 'react';
import { TextareaField, TextField } from '@/components/ui/field';
import type { CpCheckEntry } from './play-tab';

/** O que cada aba da ficha recebe da tela: dados, permissões e as ações que gravam. */
export interface CpSheetApi {
  /** Nome do personagem (para o prompt de imagem). */
  name: string;
  characterId: string;
  sheet: CyberpunkSheet;
  derived: CpDerived;
  book: CpBook;
  hp: number;
  luck: CharacterResource | null;
  canPlay: boolean;
  canEdit: boolean;
  busy: boolean;
  roll: CpRoller;
  /**
   * Humanidade em números (atual, máximo, perda de cada peça): só a vista do mestre da campanha.
   * O jogador vê sinais narrativos (`humanitySign`).
   */
  showHumanity: boolean;
  /** Rolagem sem mostrar o dado: perdas e terapia de Humanidade na vista do jogador. */
  hiddenRoll: CpRoller;
  /** Muda a ficha (na ordem dos cliques) e grava; `false` se a gravação falhou. */
  update: (change: (current: CyberpunkSheet) => CyberpunkSheet) => Promise<boolean>;
  adjust: (key: 'pv' | 'sorte', operation: TrackOperation, value: number) => Promise<void>;
  /** Evita dois testes ao mesmo tempo. */
  run: (action: () => Promise<void>) => Promise<void>;
  notify: (tone: 'success' | 'warning', title: string, description?: string) => void;
  /** Lê de novo a ficha e as trilhas, depois de uma mudança feita direto no banco. */
  refresh: () => Promise<void>;
  /** Leva para outra aba da ficha (cada informação tem uma aba dona). */
  goTo: (tab: CpSheetTab) => void;
  /** Testes rolados nesta ficha durante a sessão, do mais novo ao mais antigo. */
  checks: CpCheckEntry[];
  record: (entry: CpCheckEntry) => void;
  clearChecks: () => void;
}

/** Campo de texto que grava ao sair dele, e só se mudou. */
export function SavedText({
  id,
  label,
  value,
  onSave,
  disabled,
  max,
  area = false,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onSave: (value: string) => void;
  disabled: boolean;
  max: number;
  area?: boolean;
  hint?: ReactNode;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const props = {
    id,
    label,
    hint,
    maxLength: max,
    disabled,
    value: draft ?? value,
    onBlur: () => {
      if (draft !== null && draft !== value) onSave(draft);
      setDraft(null);
    },
  };
  return area ? (
    <TextareaField {...props} onChange={(event) => setDraft(event.target.value)} />
  ) : (
    <TextField {...props} onChange={(event) => setDraft(event.target.value)} />
  );
}

/** Número inteiro que grava ao sair do campo. */
export function SavedNumber({
  id,
  label,
  value,
  min = 0,
  max,
  onSave,
  disabled,
  hint,
  className,
}: {
  id: string;
  label: string;
  value: number;
  min?: number;
  max: number;
  onSave: (value: number) => void;
  disabled: boolean;
  hint?: ReactNode;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <TextField
      id={id}
      label={label}
      hint={hint}
      type="number"
      min={min}
      max={max}
      disabled={disabled}
      {...(className ? { fieldClassName: className } : {})}
      value={draft ?? String(value)}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        const next = Math.min(max, Math.max(min, Math.trunc(Number(draft))));
        if (draft !== null && draft.trim() && Number.isFinite(next) && next !== value) onSave(next);
        setDraft(null);
      }}
    />
  );
}

/** Quadro pequeno com um número da ficha. */
export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-md border border-line bg-sunken p-2 text-center">
      <dt className="text-xs text-fg-muted">{label}</dt>
      <dd className="tabular text-lg text-fg">{value}</dd>
    </div>
  );
}
