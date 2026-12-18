import { neonCitySceneDataUrl } from '@codexveil/ui/scene';
import { cx } from '@/lib/cx';

/** Cidade de neon à noite (capa padrão das campanhas de Cyberpunk RED). */
export function NeonCityScene({ seed, className }: { seed: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- SVG gerado no próprio app (data: URL).
    <img
      src={neonCitySceneDataUrl(seed)}
      alt=""
      aria-hidden="true"
      className={cx('block h-full w-full object-cover', className)}
    />
  );
}
