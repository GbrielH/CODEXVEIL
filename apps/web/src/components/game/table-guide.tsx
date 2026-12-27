import type { Route } from 'next';
import Link from 'next/link';

interface GuideStep {
  title: string;
  text: string;
  /** Aba da campanha onde isso fica (`''` = Visão geral). */
  tab?: { path: string; label: string };
}

/** Só como usar a tela: nada da história, das criaturas nem das notas do mestre entra aqui. */
const STEPS: GuideStep[] = [
  {
    title: 'Antes de jogar',
    text: 'Vincule um personagem à campanha. Sem ele dá para assistir, mas não para agir no seu turno.',
    tab: { path: '/personagem', label: 'Meu personagem' },
  },
  {
    title: 'Durante a sessão',
    text: 'A aba Jogo junta tudo: o mapa, a sua ficha, a ordem dos turnos e o mural de rolagens. Quando o nome destacado na ordem for o seu, é a sua vez.',
    tab: { path: '/jogo', label: 'Jogo' },
  },
  {
    title: 'Mover no mapa',
    text: 'Arraste a sua peça até o quadrado que quiser. A parte escura é o que o seu grupo ainda não descobriu.',
    tab: { path: '/mapa', label: 'Mapa' },
  },
  {
    title: 'Rolar dados',
    text: 'Escolha o dado e aperte Rolar. O resultado aparece para todos; marque “Só para o mestre” se quiser esconder dos outros jogadores. As rolagens abrem quando o mestre inicia a sessão.',
    tab: { path: '/dados', label: 'Dados' },
  },
  {
    title: 'Rever o que foi mostrado',
    text: 'Imagens, textos e pistas que o mestre mostrou ficam guardados na aba Sessão. Toque numa imagem para ampliar.',
    tab: { path: '/sessao', label: 'Sessão' },
  },
  {
    title: 'Guardar suas notas',
    text: 'Anote nomes, pistas e planos. Antes de salvar, confira quem pode ler a anotação.',
    tab: { path: '/anotacoes', label: 'Anotações' },
  },
];

/** Passo a passo da mesa para quem joga, igual para mestre e jogadores de qualquer sistema. */
export function TableGuide({
  campaignId,
  isGm,
  open,
}: {
  campaignId: string;
  isGm: boolean;
  open: boolean;
}) {
  return (
    <details open={open} className="rounded-lg border border-line bg-card p-4">
      <summary className="min-h-11 cursor-pointer content-center font-display text-lg text-fg">
        Como jogar por aqui
      </summary>
      {isGm ? (
        <p className="mt-2 text-sm text-fg-muted">
          É o que os seus jogadores leem. Eles não veem Quadro, Convites nem Configurações.
        </p>
      ) : null}
      <ol className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {STEPS.map((step, index) => (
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
    </details>
  );
}
