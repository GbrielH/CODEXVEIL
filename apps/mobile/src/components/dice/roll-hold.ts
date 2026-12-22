import { useSyncExternalStore } from 'react';

/**
 * Enquanto os dados desta tela caem, o mural fica como estava: a linha da rolagem chega pelo tempo
 * real antes de os dados pararem e entregaria o resultado.
 */
let holding = 0;
const listeners = new Set<() => void>();

function change(by: number) {
  holding += by;
  for (const listener of listeners) listener();
}

/** Segura o mural; a função devolvida solta (chamar de novo não faz nada). */
export function holdRolls(): () => void {
  let done = false;
  change(1);
  return () => {
    if (done) return;
    done = true;
    change(-1);
  };
}

export function useRollsHeld(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => holding > 0,
  );
}
