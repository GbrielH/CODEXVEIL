import { listSystems, type SystemId } from '@codexveil/rpg-systems';
import { BookOpenText, Crown, EyeOff, Map as MapIcon, ScrollText, Smartphone, Swords, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import Image from 'next/image';
import { ArcaneScene } from '@/components/brand/arcane-scene';
import { ArcaneSigil } from '@/components/brand/arcane-sigil';
import { Wordmark } from '@/components/brand/emblem';
import { SystemSymbol } from '@/components/brand/symbol-svg';
import { ButtonLink } from '@/components/ui/button';
import { Divider } from '@/components/ui/divider';
import { getSessionUser } from '@/lib/auth';
import { routes } from '@/lib/routes';

interface Feature {
  icon: ReactNode;
  title: string;
  description: string;
}

/** Uma frase por sistema, para quem ainda não conhece nenhum. */
const systemPitch: Record<SystemId, string> = {
  dnd5e: 'Fantasia clássica: heróis, magia, masmorras e dragões.',
  tormenta20: 'Fantasia épica brasileira, com heróis, deuses e magia.',
  assimilacao: 'Horror e sobrevivência num mundo tomado pela Assimilação.',
  'triangle-agency': 'Agentes de uma empresa estranha caçam anomalias da realidade.',
  ordem2: 'Investigadores enfrentam o paranormal (versão de teste do jogo).',
  'cyberpunk-red': 'Mercenários com implantes cibernéticos num futuro sombrio.',
  'som-das-seis': 'Faroeste com cartas do destino e duelos de pôquer.',
};

const features: Feature[] = [
  {
    icon: <Users className="h-6 w-6" aria-hidden="true" />,
    title: 'Campanhas e convites',
    description:
      'Crie campanhas, convide jogadores por código ou link e defina quem é mestre e quem é jogador em cada mesa.',
  },
  {
    icon: <Swords className="h-6 w-6" aria-hidden="true" />,
    title: 'Fichas que fazem as contas',
    description:
      'Cada sistema tem a própria ficha e um passo a passo para criar o personagem. Vida, testes e recursos são calculados para você.',
  },
  {
    icon: <Crown className="h-6 w-6" aria-hidden="true" />,
    title: 'Painel do mestre',
    description:
      'A vida do grupo, os personagens e inimigos da cena e a ordem de quem age, tudo na mesma tela.',
  },
  {
    icon: <MapIcon className="h-6 w-6" aria-hidden="true" />,
    title: 'Mapa e dados ao vivo',
    description:
      'Mova as peças no mapa e role os dados: quem está na mesa vê na hora, no computador ou no celular.',
  },
  {
    icon: <EyeOff className="h-6 w-6" aria-hidden="true" />,
    title: 'Roteiros com segredos protegidos',
    description:
      'Prepare a história em partes e libere cada uma na hora certa. O que está escondido nunca chega aos jogadores.',
  },
  {
    icon: <BookOpenText className="h-6 w-6" aria-hidden="true" />,
    title: 'Regras explicadas na tela',
    description:
      'Os termos vêm com explicação ao lado, e o Tomo, o assistente do site, responde às suas dúvidas durante o jogo.',
  },
];

const steps = [
  {
    icon: <ScrollText className="h-5 w-5" aria-hidden="true" />,
    title: 'Crie a campanha',
    text: 'Abra sua conta e escolha qual jogo de RPG a mesa vai usar.',
  },
  {
    icon: <Users className="h-5 w-5" aria-hidden="true" />,
    title: 'Reúna o grupo',
    text: 'Compartilhe um convite; cada jogador entra com a própria conta.',
  },
  {
    icon: <BookOpenText className="h-5 w-5" aria-hidden="true" />,
    title: 'Conduza a história',
    text: 'Fichas, notas e roteiros organizados num só lugar, no computador ou no celular.',
  },
];

export default async function HomePage() {
  const user = await getSessionUser();
  const systems = listSystems();

  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      {/* Paisagem arcana atrás do cabeçalho e do destaque, esmaecida à esquerda para o texto. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[46rem] overflow-hidden" aria-hidden="true">
        <ArcaneScene seed="Sua campanha, seu mundo" options={{ noMoon: true }} />
        <span className="absolute inset-0 bg-gradient-to-r from-charcoal-950 via-charcoal-950/80 to-charcoal-950/20" />
        <span className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-canvas to-transparent" />
      </div>
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
        <Wordmark size="sm" />
        <nav aria-label="Acesso" className="flex items-center gap-2">
          {user ? (
            <ButtonLink href={routes.dashboard} size="sm">
              Abrir painel
            </ButtonLink>
          ) : (
            <>
              <ButtonLink href={routes.signIn} variant="ghost" size="sm">
                Entrar
              </ButtonLink>
              <ButtonLink href={routes.signUp} size="sm">
                Criar conta
              </ButtonLink>
            </>
          )}
        </nav>
      </header>

      <main id="conteudo" className="flex-1 overflow-x-clip">
        <section className="mx-auto grid grid-cols-1 w-full max-w-6xl items-center gap-12 px-4 pt-10 pb-20 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:pt-20">
          <div className="animate-fade-up">
            <p className="eyebrow text-wine-300">O grimório digital de RPG de mesa</p>
            <h1 className="mt-4 text-4xl leading-[1.1] [text-shadow:0_2px_24px_rgb(0_0_0/0.8)] sm:text-6xl">
              Sua campanha.
              <br />
              Seu mundo.
              <br />
              <span className="text-wine-300">Seus segredos.</span>
            </h1>
            <p className="mt-6 max-w-xl font-serif text-lg leading-relaxed text-fg-secondary">
              O Codexveil reúne o que hoje fica espalhado entre documentos, planilhas e mensagens:
              quem está na mesa, como estão os personagens e o que o mestre ainda não revelou.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {user ? (
                <ButtonLink href={routes.dashboard} size="lg">
                  Continuar de onde parei
                </ButtonLink>
              ) : (
                <>
                  <ButtonLink href={routes.signUp} size="lg">
                    Criar conta gratuita
                  </ButtonLink>
                  <ButtonLink href={routes.signIn} variant="secondary" size="lg">
                    Já tenho conta
                  </ButtonLink>
                </>
              )}
            </div>
            <p className="mt-6 text-sm text-fg-muted">
              Funciona com {systems.length} jogos de RPG:{' '}
              {systems.map((system) => system.name).join(', ')}.
            </p>
          </div>

          {/* Tomo, o grimório mestre (mascote do redesign "Grimório Arcano"). */}
          <div className="relative mx-auto flex aspect-square w-full max-w-md items-center justify-center" aria-hidden="true">
            <div className="absolute inset-6 rounded-full bg-wine-700/25 blur-3xl" />
            {/* Encantamento: círculo arcano girando em volta do Tomo. */}
            <ArcaneSigil className="absolute -inset-[12%] h-[124%] w-[124%]" />
            <Image src="/mestre/heroi.webp" alt="" width={640} height={598} priority className="relative h-auto w-[74%] [mask-image:radial-gradient(closest-side,black_58%,transparent)]" />
          </div>
        </section>

        <section aria-labelledby="recursos" className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
          <Divider label="O que há no códex" className="mb-10" />
          <h2 id="recursos" className="sr-only">
            Recursos
          </h2>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <li key={feature.title} className="ornate rounded-lg border border-line bg-card p-6 shadow-card">
                <span className="text-fg-brand">{feature.icon}</span>
                <h3 className="mt-4 text-lg">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-muted">{feature.description}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="sistemas" className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
          <h2 id="sistemas" className="text-center text-2xl">
            Escolha o seu jogo
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-fg-muted">
            Cada campanha usa um destes sistemas, que são os conjuntos de regras do RPG. D&amp;D 5e e
            O Som das Seis já vêm com as regras para começar. Nos outros, os textos do livro
            aparecem quando você importa o exemplar que já tem.
          </p>
          <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {systems.map((system) => (
              <li
                key={system.id}
                className="flex items-start gap-3 rounded-lg border border-line bg-card p-4"
              >
                <SystemSymbol systemId={system.id} className="h-10 w-10 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-base leading-snug">{system.name}</h3>
                  <p className="mt-1 text-sm text-fg-muted">
                    {systemPitch[system.id as SystemId]}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="como-funciona" className="mx-auto w-full max-w-6xl px-4 pb-24 sm:px-6">
          <h2 id="como-funciona" className="text-center text-2xl">
            Como funciona
          </h2>
          <ol className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-parchment-400/40 font-display text-fg-accent">
                  {index + 1}
                </span>
                <div>
                  <p className="flex items-center gap-2 font-semibold text-fg">
                    <span className="text-fg-brand">{step.icon}</span>
                    {step.title}
                  </p>
                  <p className="mt-1 text-sm text-fg-muted">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-10 flex items-center justify-center gap-2 text-sm text-fg-muted">
            <Smartphone className="h-4 w-4" aria-hidden="true" />O site funciona no celular e pode ser
            instalado como aplicativo; há também um app Android em desenvolvimento.
          </p>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-xs text-fg-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} Codexveil. Cada jogo pertence aos seus autores; os créditos estão em Licenças.</p>
          <nav className="flex flex-wrap gap-4" aria-label="Transparência">
            <a href={routes.privacy} className="underline decoration-line-strong underline-offset-4 hover:text-fg">
              Privacidade
            </a>
            <a href={routes.terms} className="underline decoration-line-strong underline-offset-4 hover:text-fg">
              Termos de Uso
            </a>
            <a href={routes.licenses} className="underline decoration-line-strong underline-offset-4 hover:text-fg">
              Licenças e atribuições
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
