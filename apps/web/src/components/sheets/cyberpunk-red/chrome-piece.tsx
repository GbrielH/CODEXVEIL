'use client';

import {
  CP_CHROME_EFFECTS,
  chromeCoversHead,
  chromeLook,
  chromeOptionsIn,
  chromeSeal,
  chromeState,
  chromeSummary,
  cpCyberwareGroupHelp,
  cpEffectKindLabels,
  findCpSkill,
  fixCpItemText,
  isMedical,
  isSideMissing,
  isWeaponBay,
  pieceSideLabel,
  removalNote,
  removeCyberware,
  setBayWeapon,
  setCyberwareSide,
  slotsOf,
  slotsUsed,
  toggleSandevistan,
  weaponsForBay,
  withPieceSide,
  type CpCyberware,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { ImageIcon, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/field';
import type { useConfirm } from '@/components/ui/use-confirm';
import type { CpSheetApi } from './api';
import { chromeImageSrc } from './body-map';

export interface ChromePieceProps {
  api: CpSheetApi;
  piece: CpCyberware;
  /** Região, quando a lista mostra o corpo inteiro. */
  where?: string | undefined;
  confirm: ReturnType<typeof useConfirm>[0];
  onPhoto: (piece: CpCyberware, mode: 'add' | 'remove') => void;
  /** Abre as opções que cabem num espaço desta peça. */
  onPickSlot: (piece: CpCyberware) => void;
}

/**
 * Uma peça instalada: o que é, o que muda na ficha e, se tiver espaços, os espaços. As opções
 * aparecem só aqui dentro, porque fazem parte da peça.
 */
export function ChromePiece(props: ChromePieceProps) {
  const { api, piece, where, confirm, onPhoto, onPickSlot } = props;
  const { sheet, canPlay, busy, showHumanity } = api;
  const [slotsOpen, setSlotsOpen] = useState(false);
  const locked = !canPlay || busy;
  const state = chromeState(sheet, piece);
  const effect = isMedical(piece) ? undefined : CP_CHROME_EFFECTS[piece.key];
  const seal = chromeSeal(piece, showHumanity);
  const slots = slotsOf(sheet, piece);
  const used = slotsUsed(sheet, piece.id);
  const options = chromeOptionsIn(sheet, piece.id);
  const extras = options.filter(({ uses }) => uses === 0);
  const side = pieceSideLabel(sheet, piece);
  const slotsId = `slots-${api.characterId}-${piece.id}`;
  const remove = () =>
    void confirm({
      title: `Remover ${piece.name}?`,
      description: `${removalNote(piece, api.book).text} O que estiver instalado nele sai junto. O que o cromo levou da sua mente não volta sozinho: só com terapia.`,
      confirmLabel: 'Remover',
      tone: 'danger',
    }).then(async (ok) => {
      if (!ok) return;
      const done = await api.update((current) => removeCyberware(current, piece.id));
      if (done && chromeLook(piece)) onPhoto(withPieceSide(sheet, piece), 'remove');
    });
  return (
    <div className="rounded-md border border-line bg-sunken/60">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 p-2 [&::-webkit-details-marker]:hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- imagem estática */}
          <img
            src={chromeImageSrc(sheet, piece)}
            alt=""
            aria-hidden="true"
            width={56}
            height={56}
            className="h-14 w-14 shrink-0 rounded-md bg-black object-cover mix-blend-screen"
          />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-fg">
                {piece.name}
                {side ? ` (${side})` : ''}
              </span>
              {where ? <Badge>{where}</Badge> : null}
              {isMedical(piece) ? <Badge tone="success">Classe médica</Badge> : null}
              {piece.active ? <Badge tone="success">Ligado</Badge> : null}
            </span>
            <span className="block truncate text-xs text-fg-secondary">
              {effect?.text ?? chromeSummary(piece)}
            </span>
            {state ? <span className="block text-xs text-fg-muted">{state}</span> : null}
          </span>
        </summary>
        <div className="flex flex-col gap-2 border-t border-line p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={seal.tone}>{seal.text}</Badge>
            {effect ? <Badge tone="info">{cpEffectKindLabels[effect.kind]}</Badge> : null}
            {piece.skill ? <Badge tone="info">{findCpSkill(piece.skill)?.label}</Badge> : null}
            {chromeCoversHead(piece) ? <Badge>Protege o corpo e a cabeça</Badge> : null}
            <span className="ml-auto flex flex-wrap items-center gap-1">
              {chromeLook(piece) ? (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<ImageIcon className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => onPhoto(withPieceSide(sheet, piece), 'add')}
                >
                  Prompt para a foto
                </Button>
              ) : null}
              {piece.key === 'sandevistan' ? (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={locked}
                  onClick={() => void api.update(toggleSandevistan)}
                >
                  {piece.active ? 'Desligar' : 'Ativar (+3 Iniciativa)'}
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="ghost"
                icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                disabled={locked}
                onClick={remove}
              >
                Remover
              </Button>
            </span>
          </div>
          {effect ? <p className="font-medium text-fg">{effect.text}</p> : null}
          {isSideMissing(sheet, piece) ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
              <span>
                De que lado do corpo está? A ficha ainda não sabe; anote para o mapa, o prompt da
                foto e a loja acertarem.
              </span>
              {(['direito', 'esquerdo'] as const).map((value) => (
                <Button
                  key={value}
                  size="sm"
                  variant="secondary"
                  disabled={locked}
                  onClick={() =>
                    void api.update((current) => setCyberwareSide(current, piece.id, value))
                  }
                >
                  Lado {value}
                </Button>
              ))}
            </div>
          ) : null}
          <p className="whitespace-pre-wrap text-fg-secondary">
            {(piece.text && fixCpItemText(piece.key, piece.text)) ||
              cpCyberwareGroupHelp[piece.group]}
          </p>
        </div>
      </details>
      {isWeaponBay(piece.key) ? <WeaponBay api={api} piece={piece} /> : null}
      {slots ? (
        <div className="border-t border-line px-2 py-2">
          <button
            type="button"
            aria-expanded={slotsOpen}
            aria-controls={slotsId}
            onClick={() => setSlotsOpen((open) => !open)}
            className="flex min-h-11 w-full items-center gap-3 rounded-md px-1 text-left hover:bg-hover"
          >
            <span className="cp-slots tabular">
              Slots {used}/{slots}
            </span>
            <span className="text-xs text-fg-muted">
              {slotsOpen
                ? 'Fechar'
                : used < slots
                  ? 'Toque para ver os espaços e instalar opções nesta peça'
                  : 'Cheio: toque para ver o que está instalado'}
            </span>
          </button>
          {slotsOpen ? (
            <ul id={slotsId} className="mt-2 flex flex-col gap-2 border-l-2 border-line pl-3">
              {options
                .filter(({ uses }) => uses > 0)
                .map((option) => (
                  <li key={option.id}>
                    <ChromePiece {...props} piece={option} where={undefined} />
                  </li>
                ))}
              {Array.from({ length: Math.max(0, slots - used) }, (_, index) => (
                <li key={`vazio-${index}`}>
                  <button
                    type="button"
                    disabled={locked || !api.book.cyberware.length}
                    onClick={() => onPickSlot(piece)}
                    className="flex min-h-11 w-full items-center gap-2 rounded-md border border-dashed border-line-strong px-3 py-2 text-left text-sm text-fg-secondary transition-colors hover:bg-hover disabled:opacity-60"
                  >
                    <Plus className="h-4 w-4 text-fg-accent" aria-hidden="true" />
                    Espaço vazio: escolher uma opção que cabe aqui
                  </button>
                </li>
              ))}
              {extras.length ? (
                <li className="pt-1 text-xs text-fg-muted">Também nesta peça, sem ocupar espaço</li>
              ) : null}
              {extras.map((option) => (
                <li key={option.id}>
                  <ChromePiece {...props} piece={option} where={undefined} />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : options.length ? (
        <ul className="flex flex-col gap-2 border-t border-line p-2 pl-4">
          {options.map((option) => (
            <li key={option.id}>
              <ChromePiece {...props} piece={option} where={undefined} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Qual arma da ficha está guardada dentro do braço (Arma à Distância ou Branca Embutida). */
function WeaponBay({ api, piece }: { api: CpSheetApi; piece: CpCyberware }) {
  const choices = weaponsForBay(api.sheet, piece);
  const stored = choices.find(({ weapon }) => weapon.host === piece.id);
  return (
    <div className="border-t border-line p-3">
      <SelectField
        id={`bay-${api.characterId}-${piece.id}`}
        label="Arma guardada nesta peça"
        hint={
          choices.length
            ? 'Continua nos Ataques com o próprio dano e munição; aqui você só diz qual está escondida no braço.'
            : piece.key === 'arma-branca-embutida'
              ? 'Compre uma arma branca na aba Equipamento e escolha aqui.'
              : 'Compre uma arma de fogo de uma mão na aba Equipamento e escolha aqui.'
        }
        value={stored ? String(stored.index) : ''}
        disabled={!api.canPlay || api.busy || !choices.length}
        onChange={(event) => {
          const { value } = event.target;
          void api.update((current) =>
            setBayWeapon(current, piece.id, value === '' ? null : Number(value)),
          );
        }}
      >
        <option value="">Nenhuma</option>
        {choices.map(({ index, weapon }) => (
          <option key={index} value={index}>
            {weapon.name} ({weapon.damage})
          </option>
        ))}
      </SelectField>
    </div>
  );
}
