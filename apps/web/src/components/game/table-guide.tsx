import { TABLE_GUIDE_STEPS } from '@codexveil/domain';
import type { Route } from 'next';
import Link from 'next/link';

/** Passo a passo da mesa para quem joga, igual para mestre e jogadores de qualquer sistema. */
export function TableGuide({ campaignId, isGm }: { campaignId: string; isGm: boolean }) {
  return (
    <section aria-labelledby="como-usar" className="rounded-lg border border-line bg-card p-4">
      <h2 id="como-usar" className="text-2xl">
        Como usar o Codexveil
      </h2>
      {isGm ? (
        <p className="mt-2 text-sm text-fg-muted">
          É o que os seus jogadores leem. Eles não veem Quadro, Convites nem Configurações.
        </p>
      ) : null}
      <ol className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {TABLE_GUIDE_STEPS.map((step, index) => (
          <li key={step.title} className="rounded-md border border-line bg-sunken/50 p-3">
            <h3 className="font-medium text-fg">
              {index + 1}. {step.title}
            </h3>
            <p className="mt-1 text-sm text-fg-secondary">{step.text}</p>
            {step.tab && !(isGm && step.tab.path === '/personagem') ? (
              <Link
                href={`/campanhas/${campaignId}${step.tab.path}` as Route}
                className="mt-1 inline-flex min-h-11 items-center text-sm text-fg-accent underline-offset-4 hover:underline"
              >
                Abrir {step.tab.label}
              </Link>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
