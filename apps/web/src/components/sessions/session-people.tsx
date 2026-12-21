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

/** Só para o mestre: quem está na sessão (citado no roteiro ou no quadro, ou anexado à mão). */
export function SessionPeople({
  people,
  libraryHref,
}: {
  people: readonly SessionPerson[];
  libraryHref: string;
}) {
  return (
    <Card>
      <CardHeader
        icon={<Star className="h-5 w-5" aria-hidden="true" />}
        title="NPCs e inimigos desta sessão"
        description="Entram sozinhos quando o nome aparece no roteiro ou no quadro da sessão. Para anexar à mão, marque a estrela ao lado do nome em Jogo → Mapa → NPCs e monstros → Todos."
      />
      {people.length === 0 ? (
        <p className="text-sm text-fg-muted">
          Ninguém ainda. Cite um NPC da{' '}
          <Link href={libraryHref as Route} className="text-fg-brand underline">
            Biblioteca
          </Link>{' '}
          no roteiro e ele aparece aqui.
        </p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {people.map((person) => (
            <li key={person.id}>
              <Link
                href={person.href as Route}
                className="flex items-center gap-3 rounded-lg border border-line bg-raised p-2 hover:border-line-strong hover:bg-hover"
              >
                <Portrait name={person.name} url={person.portraitUrl} size="sm" />
                <span className="flex min-w-0 flex-col">
                  <strong className="truncate text-sm text-fg">{person.name}</strong>
                  <span className="truncate text-xs text-fg-muted">{person.subtitle}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
