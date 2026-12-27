/** O clique vai trocar de página nesta aba? Fica de fora nova aba, download, âncora e site externo. */
export function startsNavigation(event: MouseEvent, currentUrl: string): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return false;
  const target = event.target as Element | null;
  const link = target?.closest?.<HTMLAnchorElement>('a[href]');
  if (!link || link.hasAttribute('download')) return false;
  if (link.target && link.target !== '_self') return false;
  // Botão dentro de um cartão com link: o clique é do botão.
  const control = target?.closest('button, input, select, textarea, label');
  if (control && link.contains(control)) return false;
  const from = new URL(currentUrl);
  const to = new URL(link.href, from);
  if (to.pathname.startsWith('/api/')) return false;
  return to.origin === from.origin && (to.pathname !== from.pathname || to.search !== from.search);
}
