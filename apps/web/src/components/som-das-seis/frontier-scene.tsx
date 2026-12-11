import { frontierSceneDataUrl } from '@codexveil/ui/scene';
import { cx } from '@/lib/cx';

/** Pôr do sol no deserto (capa padrão das campanhas de O Som das Seis). */
export function FrontierScene({ seed, className }: { seed: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- SVG gerado no próprio app (data: URL).
    <img src={frontierSceneDataUrl(seed)} alt="" aria-hidden="true" className={cx('block h-full w-full object-cover', className)} />
  );
}
