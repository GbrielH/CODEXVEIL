import { listSystems, type SystemId } from '@codexveil/rpg-systems';
import {
  CP_VEHICLE_PHOTOS,
  CP_WEAPON_PHOTOS,
  CP_VEHICLE_PHOTO_NOTICE,
  CP_VEHICLE_PHOTO_NOTICE_EN,
} from '@codexveil/rpg-systems/cyberpunk-red';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Wordmark } from '@/components/brand/emblem';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { routes } from '@/lib/routes';

export const metadata: Metadata = { title: 'Licenças e atribuições' };

/** Em palavras simples, o que o Codexveil usa de cada jogo. */
const systemUse: Record<SystemId, string> = {
  dnd5e:
    'A editora liberou para uso gratuito uma parte das regras, chamada SRD. É dela que vêm as classes, espécies, antecedentes, talentos, equipamentos e condições. O Codexveil traduziu os nomes para o português (menos os das magias), resumiu as regras com palavras próprias e trocou as medidas para metros e quilos. As descrições completas das magias não são copiadas.',
  tormenta20:
    'As regras do jogo têm uma licença aberta, que permite o uso. O mundo, os nomes próprios e os textos do livro não são copiados: aparecem só quando você importa o seu exemplar.',
  assimilacao:
    'Este jogo não tem licença aberta. O Codexveil faz só as contas da ficha. Os textos do livro aparecem quando você importa o seu exemplar.',
  'triangle-agency':
    'Este jogo não tem licença aberta. O Codexveil faz só as contas da ficha. Os textos do livro aparecem quando você importa o seu exemplar.',
  ordem2:
    'Este jogo não tem licença aberta. As regras foram resumidas com palavras nossas. Os textos, mapas e missões aparecem quando você importa o seu exemplar.',
  'cyberpunk-red':
    'Este jogo não tem licença aberta, e o Codexveil não é um produto oficial dele. O site faz só as contas da ficha. Os textos e as tabelas do livro aparecem quando você importa o seu exemplar.',
  'som-das-seis':
    'O autor permite usar e adaptar as regras, desde que o nome dele apareça e que o resultado siga a mesma licença.',
};
const OPEN_LICENSE: readonly string[] = ['dnd5e', 'tormenta20', 'som-das-seis'];

const thirdParty = [
  { name: 'Cinzel, Inter e Alegreya (fontes)', license: 'SIL Open Font License 1.1' },
  { name: 'Lucide (ícones de interface)', license: 'ISC' },
  { name: 'Next.js, React, Expo e React Native', license: 'MIT' },
  { name: 'Supabase JS', license: 'MIT' },
  {
    name: 'RNNoise (redução de ruído na call), via web-noise-suppressor',
    license: 'BSD-3-Clause / MIT',
  },
];

export default function LicensesPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <Link href={routes.home} className="inline-flex">
        <Wordmark size="sm" />
      </Link>
      <main id="conteudo" className="mt-10 flex flex-col gap-8">
        <PageHeader
          eyebrow="Transparência"
          title="Licenças e atribuições"
          description="De quem é cada coisa que aparece no site e o que os autores permitem. O Codexveil não copia textos de livros vendidos: eles só aparecem quando você importa o seu."
        />
        {listSystems().map((system) => (
          <Card key={system.id} ornate>
            <h2 className="text-lg">{system.name}</h2>
            <p className="mt-2 text-sm text-fg-secondary">{systemUse[system.id as SystemId]}</p>
            <p className="mt-4 text-xs text-fg-muted">
              Crédito dos autores{system.id === 'dnd5e' ? ' (em inglês, como a licença pede)' : ''}:
            </p>
            <blockquote
              lang={system.id === 'dnd5e' ? 'en' : undefined}
              className="mt-1 border-l-2 border-parchment-400/50 pl-4 font-serif text-sm italic text-fg-secondary"
            >
              {system.license.attribution}
            </blockquote>
            <p className="mt-3 flex flex-wrap gap-x-4 text-sm">
              <a
                href={system.license.licenseUrl}
                className="inline-flex min-h-11 items-center underline underline-offset-4"
                rel="noreferrer"
              >
                {OPEN_LICENSE.includes(system.id)
                  ? `Licença: ${system.license.licenseName}`
                  : 'Site da editora'}
              </a>
              {system.license.sourceUrl !== system.license.licenseUrl ? (
                <a
                  href={system.license.sourceUrl}
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                  rel="noreferrer"
                >
                  Página do jogo
                </a>
              ) : null}
            </p>
          </Card>
        ))}
        <Card>
          <h2 className="text-lg">Capturas de Cyberpunk 2077</h2>
          <p className="mt-2 text-sm text-fg-secondary">
            Alguns veículos e armas da ficha de Cyberpunk RED aparecem no site com uma captura
            oficial do jogo, recortada e sem outra mudança. {CP_VEHICLE_PHOTO_NOTICE} Seguimos as{' '}
            <a
              href="https://www.cdprojektred.com/en/fan-content"
              className="underline underline-offset-4"
              rel="noreferrer"
            >
              regras de conteúdo de fã
            </a>{' '}
            dela. O aplicativo de celular não usa essas imagens.
          </p>
          <blockquote
            lang="en"
            className="mt-3 border-l-2 border-parchment-400/50 pl-4 font-serif text-sm italic text-fg-secondary"
          >
            {CP_VEHICLE_PHOTO_NOTICE_EN}
          </blockquote>
          <ul className="mt-3 divide-y divide-line text-sm">
            {[...Object.values(CP_VEHICLE_PHOTOS), ...Object.values(CP_WEAPON_PHOTOS)].map(
              (photo) => (
                <li key={photo.src} className="flex flex-wrap items-center justify-between gap-x-4">
                  <span className="first-letter:uppercase">{photo.model}</span>
                  <a
                    href={photo.source}
                    className="inline-flex min-h-11 items-center underline underline-offset-4"
                    rel="noreferrer"
                    aria-label={`Imagem original: ${photo.model}`}
                  >
                    Imagem original
                  </a>
                </li>
              ),
            )}
          </ul>
        </Card>
        <Card>
          <h2 className="text-lg">Ícones de classes e espécies</h2>
          <p className="mt-2 text-sm text-fg-secondary">
            Ícones de{' '}
            <a
              href="https://game-icons.net"
              className="underline underline-offset-4"
              rel="noreferrer"
            >
              game-icons.net
            </a>
            , de Lorc e Delapouite, sob a licença{' '}
            <a
              href="https://creativecommons.org/licenses/by/3.0/"
              className="underline underline-offset-4"
              rel="noreferrer"
            >
              CC BY 3.0
            </a>
            . Usados sem alteração do desenho, com a cor do tema do Codexveil. As ilustrações
            oficiais de D&amp;D são da Wizards of the Coast e não são reproduzidas aqui; a ficha
            leva ao D&amp;D Beyond para vê-las.
          </p>
        </Card>
        <Card>
          <h2 className="text-lg">Programas e letras de outras pessoas</h2>
          <p className="mt-2 text-sm text-fg-secondary">
            O site foi feito com estes projetos gratuitos. Ao lado, o nome da licença de cada um.
          </p>
          <ul className="mt-3 divide-y divide-line text-sm">
            {thirdParty.map((item) => (
              <li key={item.name} className="flex flex-wrap justify-between gap-x-4 py-2">
                <span>{item.name}</span>
                <span className="text-fg-muted">{item.license}</span>
              </li>
            ))}
          </ul>
        </Card>
        <p className="text-sm text-fg-muted">
          Algo seu está aqui sem crédito ou sem permissão?{' '}
          <Link href={`${routes.privacy}#contato`} className="underline underline-offset-4">
            Veja como falar com a gente
          </Link>
          .
        </p>
      </main>
    </div>
  );
}
