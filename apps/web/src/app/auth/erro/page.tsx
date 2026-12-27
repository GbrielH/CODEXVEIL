import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { Emblem } from '@/components/brand/emblem';
import { Alert } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import type { AuthFailure } from '../confirmar/reason';

export const metadata: Metadata = { title: 'Não foi possível continuar' };

interface Reason {
  title: string;
  /** O que aconteceu. */
  cause: string;
  /** O que a pessoa faz agora. */
  next: string;
  action: { href: Route; label: string };
}

const signIn = { href: routes.signIn, label: 'Ir para o login' };
const newPasswordLink = { href: routes.forgotPassword, label: 'Pedir novo link de senha' };

const reasons: Record<AuthFailure, Reason> = {
  cancelado: {
    title: 'O login com Google foi cancelado',
    cause: 'A permissão não foi dada na tela do Google, então você não entrou.',
    next: 'Volte ao login e tente de novo. Se preferir, entre com e-mail e senha.',
    action: signIn,
  },
  provedor: {
    title: 'O login não respondeu',
    cause: 'O serviço que confirma a sua conta devolveu um erro. O problema não é a sua senha.',
    next: 'Espere alguns minutos e tente entrar de novo.',
    action: signIn,
  },
  'outro-navegador': {
    title: 'Este link não pôde ser usado aqui',
    cause:
      'Ele foi aberto num navegador ou aparelho diferente daquele em que você pediu, já foi usado ou passou da validade.',
    next: 'Se você estava confirmando a conta, tente entrar: ela já pode estar ativa. Se estava trocando a senha, peça outro link e abra-o neste mesmo navegador.',
    action: signIn,
  },
  'link-senha': {
    title: 'O link da senha não vale mais',
    cause: 'Ele vale por uma hora e funciona uma única vez.',
    next: 'Peça outro link e abra o e-mail mais recente que chegar.',
    action: newPasswordLink,
  },
  'link-conta': {
    title: 'O link de confirmação não vale mais',
    cause: 'Ele vale por uma hora e funciona uma única vez.',
    next: 'Tente entrar: se você já tinha clicado no link, a conta está ativa. Se não entrar, crie a conta de novo com o mesmo e-mail para receber outro link.',
    action: signIn,
  },
  'link-invalido': {
    title: 'O link não vale mais',
    cause: 'Links de e-mail valem por uma hora e funcionam uma única vez.',
    next: 'Tente entrar. Se o link era para trocar a senha, peça outro.',
    action: signIn,
  },
  'link-incompleto': {
    title: 'O link está incompleto',
    cause: 'Faltou uma parte do endereço. Isso acontece quando o link é copiado pela metade.',
    next: 'Volte ao e-mail e toque no botão dele, sem copiar o endereço.',
    action: signIn,
  },
  configuracao: {
    title: 'O login está desligado agora',
    cause: 'Falta uma configuração no site. Não é nada com a sua conta.',
    next: 'Tente mais tarde.',
    action: { href: routes.home, label: 'Voltar ao início' },
  },
};

const unknown: Reason = {
  title: 'Não foi possível entrar',
  cause: 'O login foi interrompido antes de terminar.',
  next: 'Volte ao login e tente de novo.',
  action: signIn,
};

export default async function AuthErrorPage({ searchParams }: PageProps<'/auth/erro'>) {
  const { motivo } = await searchParams;
  const reason =
    typeof motivo === 'string' && Object.hasOwn(reasons, motivo)
      ? reasons[motivo as AuthFailure]
      : unknown;
  const second = reason.action === newPasswordLink ? signIn : newPasswordLink;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <main id="conteudo" className="flex w-full max-w-md flex-col items-center gap-6 text-center">
        <Link href={routes.home} aria-label="Codexveil — página inicial">
          <Emblem className="h-14 w-14" />
        </Link>
        <h1 className="text-2xl">{reason.title}</h1>
        <Alert tone="warning" className="text-left">
          <p>{reason.cause}</p>
          <p className="mt-2">
            <strong className="text-fg">O que fazer:</strong> {reason.next}
          </p>
        </Alert>
        <div className="flex flex-wrap justify-center gap-2">
          <ButtonLink href={reason.action.href}>{reason.action.label}</ButtonLink>
          {motivo === 'configuracao' ? null : (
            <ButtonLink href={second.href} variant="secondary">
              {second.label}
            </ButtonLink>
          )}
        </div>
      </main>
    </div>
  );
}
