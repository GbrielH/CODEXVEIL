import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const { CallStart } = await import('./call-start');

it('sala nova começa com sala de espera, e criar não promete entrar', () => {
  const html = renderToStaticMarkup(
    createElement(CallStart, { campaigns: [{ id: 'c1', name: 'Mesa' }] }),
  );
  const options = html.split('<label').filter((part) => part.includes('type="radio"'));
  expect(options).toHaveLength(3);
  expect(options.filter((part) => /checked=""/.test(part))).toHaveLength(1);
  expect(options.find((part) => /checked=""/.test(part))).toContain('Sala de espera');
  expect(html).not.toContain('Criar e entrar');
});
