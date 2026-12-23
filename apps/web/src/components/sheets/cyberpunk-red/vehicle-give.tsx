'use client';

import type { VehicleRecipient } from '@codexveil/database';
import { ChevronRight } from 'lucide-react';
import { useId, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { TextField } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Painel com as fichas que podem receber o veículo. Escolher leva à confirmação. */
export function VehicleGivePanel({
  vehicleName,
  recipients,
  onChoose,
  onClose,
}: {
  vehicleName: string;
  recipients: VehicleRecipient[];
  onChoose: (to: VehicleRecipient) => void;
  onClose: () => void;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const found = recipients.filter((item) => plain(item.name).includes(plain(query.trim())));
  return (
    <Modal
      open
      onClose={onClose}
      title="Passar para outra ficha"
      description={`Escolha quem fica com ${vehicleName}. É de graça: não mexe no dinheiro de ninguém.`}
    >
      {recipients.length > 6 ? (
        <TextField
          id={`${id}-busca`}
          label="Buscar ficha"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      ) : null}
      {found.length ? (
        <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto">
          {found.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onChoose(item)}
                className="flex min-h-11 w-full items-center gap-3 rounded-md border border-line bg-card px-3 py-2 text-left text-sm text-fg hover:border-line-strong hover:bg-hover"
              >
                <span className="min-w-0 flex-1 break-words">{item.name}</span>
                {item.isNpc ? <Badge>NPC</Badge> : null}
                <ChevronRight className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">Nenhuma ficha com esse nome.</p>
      )}
    </Modal>
  );
}
