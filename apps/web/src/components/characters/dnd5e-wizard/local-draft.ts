const DRAFT_CHANGED = 'codexveil:dnd5e-draft-changed';

export function subscribeStorage(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(DRAFT_CHANGED, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(DRAFT_CHANGED, onChange);
  };
}

export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string | null): boolean {
  try {
    const storage = window.localStorage;
    if (value === null) {
      storage.removeItem(key);
      if (storage.getItem(key) !== null) return false;
    } else {
      storage.setItem(key, value);
    }
  } catch {
    return false;
  }
  // O evento storage só chega às outras abas.
  window.dispatchEvent(new Event(DRAFT_CHANGED));
  return true;
}
