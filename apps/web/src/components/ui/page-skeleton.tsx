import { cx } from '@/lib/cx';
import { Skeleton } from './states';

/**
 * Esqueleto de uma tela que ainda está buscando os dados: reserva o lugar do título e dos blocos,
 * sem cobrir o menu nem o que já está pronto. O texto é só para leitores de tela.
 */
export function PageSkeleton({
  label,
  layout = 'cards',
  className,
}: {
  label: string;
  /** `cards`: grade de cartões; `detail`: conteúdo com coluna lateral; `reading`: texto corrido. */
  layout?: 'cards' | 'detail' | 'reading';
  className?: string;
}) {
  return (
    <div role="status" className={cx('flex flex-col gap-6', className)}>
      <span className="sr-only">{label}</span>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-56 max-w-[70%]" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      {layout === 'cards' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className={cx('h-40 rounded-xl', index > 2 && 'max-sm:hidden')} />
          ))}
        </div>
      ) : layout === 'detail' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-64 rounded-xl max-lg:hidden" />
        </div>
      ) : (
        <div className="flex max-w-3xl flex-col gap-3">
          {['w-full', 'w-11/12', 'w-full', 'w-10/12', 'w-full', 'w-7/12'].map((width, index) => (
            <Skeleton key={index} className={cx('h-4', width)} />
          ))}
        </div>
      )}
    </div>
  );
}
