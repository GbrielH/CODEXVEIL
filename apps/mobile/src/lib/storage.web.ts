/**
 * Armazenamento do app aberto no navegador. O SQLite do Expo usa ali um arquivo que só uma aba pode
 * abrir: na segunda aba a entrada ficava carregando para sempre. O localStorage serve a todas.
 */
const memory = new Map<string, string>();

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    // Navegador com armazenamento bloqueado: a sessão dura enquanto a aba estiver aberta.
    return memory.get(key) ?? null;
  }
}
function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    memory.set(key, value);
  }
}
function remove(key: string): void {
  memory.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Já saiu da memória acima.
  }
}

const storage = {
  getItemSync: read,
  setItemSync: write,
  removeItemSync: remove,
  getItem: (key: string) => Promise.resolve(read(key)),
  setItem: (key: string, value: string) => Promise.resolve(write(key, value)),
  removeItem: (key: string) => Promise.resolve(remove(key)),
};
export default storage;
