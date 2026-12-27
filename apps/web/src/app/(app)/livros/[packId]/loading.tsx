import { PageSkeleton } from '@/components/ui/page-skeleton';

export default function BookLoading() {
  return <PageSkeleton label="Carregando o livro…" layout="reading" />;
}
