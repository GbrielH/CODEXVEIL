import { useState } from 'react';

/** Grupos abertos em cada tela, só enquanto o app está aberto: na próxima vez nascem fechados. */
const memory = new Map<string, ReadonlySet<string>>();

export function useOpenSections(scope: string) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => memory.get(scope) ?? new Set());
  return {
    isOpen: (id: string) => open.has(id),
    toggle: (id: string) => {
      const next = new Set(open);
      if (!next.delete(id)) next.add(id);
      memory.set(scope, next);
      setOpen(next);
    },
  };
}
