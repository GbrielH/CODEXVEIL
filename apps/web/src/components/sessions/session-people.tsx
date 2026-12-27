import { Star } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { Portrait } from '@/components/characters/portrait';
import { Card, CardHeader } from '@/components/ui/card';

export interface SessionPerson {
  id: string;
  name: string;
  subtitle: string;
  portraitUrl: string | null;
  href: string;
}

/** Só para o mestre: quem está na sessão (card no quadro, bloco do roteiro ou estrela à mão). */
export function SessionPeople({
  people,
  boardHref,
  narrow = false,
}: {
  people: readonly SessionPerson[];
  boardHref: string;
  /** Num painel estreito: uma coluna só. */
  narrow?: boolean;
}) {
  return (
    <Card>
      <CardHeader
        icon={<Star className="h-5 w-5" aria-hidden="true" />}
        title="NPCs e inimigos desta sessão"
        description="Só você vê esta lista. Entra quem você põe como card no Quadro, como bloco de personagem no roteiro ou com a estrela em Jogo → Mapa → NPCs e inimigos."
      />
      {people.length === 0 ? (
        <p className="text-sm text-fg-muted">
          Ninguém ainda. Abra o{' '}
          <Link href={boardHref as Route} className="text-fg-brand underline">
            Quadro
          </Link>
          , toque em Personagem e escolha quem vai aparecer.
        </p>
      ) : (
        <ul className={narrow ? 'grid gap-2' : 'grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3'}>
          {people.map((person) => (
            <li key={person.id}>
              <Link
                href={person.href as Route}
                className="flex items-center gap-3 rounded-lg border border-line bg-raised p-2 hover:border-line-strong hover:bg-hover"
              >
                <Portrait name={person.name} url={person.portraitUrl} size="sm" />
                <span className="flex min-w-0 flex-col">
                  <strong className="text-sm break-words text-fg">{person.name}</strong>
                  <span className="text-xs break-words text-fg-muted">{person.subtitle}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
