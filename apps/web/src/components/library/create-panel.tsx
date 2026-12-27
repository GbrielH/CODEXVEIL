'use client';

import { Plus, X } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';

/**
 * Botões de criar da Biblioteca: o formulário só aparece depois do toque, um por vez, para a lista
 * não disputar a tela com ele. Fechado, ele continua montado: o que já foi escrito não se perde.
 */
export function CreatePanel({
  options,
}: {
  options: { key: string; label: string; title: string; description: string; content: ReactNode }[];
}) {
  const id = useId();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Criar" className="flex flex-wrap gap-2">
        {options.map((option, index) => (
          <Button
            key={option.key}
            variant={index === 0 ? 'primary' : 'secondary'}
            aria-expanded={option.key === open}
            aria-controls={option.key === open ? id : undefined}
            icon={
              option.key === open ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )
            }
            onClick={() => setOpen(option.key === open ? null : option.key)}
          >
            {option.label}
          </Button>
        ))}
      </div>
      {options.map((option) => (
        <div
          key={option.key}
          id={option.key === open ? id : undefined}
          hidden={option.key !== open}
          className="max-w-2xl"
        >
          <Card ornate>
            <CardHeader title={option.title} description={option.description} />
            {option.content}
          </Card>
        </div>
      ))}
    </div>
  );
}
