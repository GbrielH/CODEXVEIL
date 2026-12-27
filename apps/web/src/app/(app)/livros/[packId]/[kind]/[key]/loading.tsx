import { PageSkeleton } from '@/components/ui/page-skeleton';

export default function BookEntryLoading() {
  return <PageSkeleton label="Carregando a página do livro…" layout="reading" />;
}
