import { PageSkeleton } from '@/components/ui/page-skeleton';

export default function SessionLoading() {
  return <PageSkeleton label="Carregando a sessão…" layout="detail" />;
}
