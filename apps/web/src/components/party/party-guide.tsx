import {
  PARTY_HEROES,
  PARTY_LIMITS,
  PARTY_OUTCOMES,
  PARTY_SAMPLE_ADVENTURE,
} from '@codexveil/domain';
import { BookOpenText } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';

/** O que cada faixa do d20 quer dizer, para quem nunca viu um dado de RPG. */
export function DieGuide() {
  return (
    <div className="text-sm text-fg-secondary">
      <p>
        <strong className="text-fg">d20</strong> é um dado de 20 lados. Aqui o próprio site sorteia
        um número de 1 a 20 e mostra na tela de todos. Quanto maior, melhor:
      </p>
      <dl className="mt-3 flex flex-col gap-2">
        {PARTY_OUTCOMES.map((band) => (
          <div key={band.key} className="flex gap-3">
            <dt className="tabular w-14 shrink-0 font-semibold text-fg-accent">
              {band.min === band.max ? band.min : `${band.min} a ${band.max}`}
            </dt>
            <dd>
              <strong className="text-fg">{band.label}:</strong> {band.hint}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const PHASES = [
  { name: 'Cena', text: 'O mestre conta o que está acontecendo. Sem relógio.' },
  {
    name: 'Escrita',
    text: 'Cada jogador escreve o que o herói dele faz. O relógio conta, e ninguém vê a ação dos outros.',
  },
  {
    name: 'Votação',
    text: 'As ações aparecem sem o nome de quem escreveu, e cada um vota na melhor. O relógio conta de novo, do começo.',
  },
  { name: 'Revelação', text: 'Aparecem os autores e os votos. Se empatar, o mestre escolhe.' },
  {
    name: 'Dado',
    text: 'O mestre rola o d20, que decide como a ação vencedora termina. Quem escreveu ganha 1 ponto.',
  },
];

/** O que dá para jogar e como funciona uma rodada, antes de criar ou entrar. */
export function PartyGuide() {
  const { title, scenes } = PARTY_SAMPLE_ADVENTURE;
  return (
    <Card>
      <CardHeader
        icon={<BookOpenText className="h-5 w-5" aria-hidden="true" />}
        title="O que dá para jogar"
        description={`De ${PARTY_LIMITS.minPlayers} a ${PARTY_LIMITS.maxPlayers} jogadores, além do mestre. Dá para testar com 1 jogador, mas a votação só tem graça a partir de ${PARTY_LIMITS.minPlayers}.`}
      />
      <ul className="grid grid-cols-1 gap-3 text-sm text-fg-secondary md:grid-cols-2">
        <li>
          <strong className="text-fg">História pronta: “{title}”.</strong> São {scenes.length} cenas
          curtas já escritas, com uma luta no final. Boa para a primeira vez.
        </li>
        <li>
          <strong className="text-fg">História livre.</strong> O mestre escreve as próprias cenas e
          abre uma luta quando quiser, com as mesmas regras.
        </li>
      </ul>
      <p className="mt-3 text-sm text-fg-muted">
        O mestre escolhe a história dentro da sala e pode misturar as duas. Cada jogador escolhe um
        entre {PARTY_HEROES.length} heróis prontos: não precisa de ficha.
      </p>
      <div className="mt-6 grid grid-cols-1 gap-6 border-t border-line pt-5 lg:grid-cols-2">
        <section>
          <h3 className="mb-3 font-semibold text-fg">Uma rodada, passo a passo</h3>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm text-fg-secondary">
            {PHASES.map((phase) => (
              <li key={phase.name}>
                <strong className="text-fg">{phase.name}.</strong> {phase.text}
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h3 className="mb-3 font-semibold text-fg">O que o dado decide</h3>
          <DieGuide />
        </section>
      </div>
    </Card>
  );
}
