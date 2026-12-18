import { ArcaneScene } from '@/components/brand/arcane-scene';
import { NeonCityScene } from '@/components/cyberpunk-red/neon-city-scene';
import { FrontierScene } from '@/components/som-das-seis/frontier-scene';
import { cx } from '@/lib/cx';

/**
 * Capa da campanha (URL assinada de curta duração do Storage privado) ou, sem imagem, uma
 * paisagem arcana gerada pelo nome (cada campanha tem a sua). O tamanho vem de `className`.
 */
export function CampaignCover({
  url,
  name,
  className,
  natural = false,
  systemId,
}: {
  url: string | null;
  name: string;
  className?: string;
  /**
   * A altura segue a proporção da imagem enviada (na largura toda): uma cópia invisível dá o
   * tamanho e a visível cobre por cima, recortando só se passar dos limites de `className`.
   */
  natural?: boolean;
  /** Sistema da campanha: O Som das Seis ganha o pôr do sol no deserto em vez da cena arcana. */
  systemId?: string;
}) {
  if (url && natural) {
    return (
      <span className={cx('relative block overflow-hidden bg-wine-950', className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" aria-hidden="true" className="invisible block h-auto w-full" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" />
      </span>
    );
  }
  // Quem passa `absolute` (fundo de banner/cartão) não pode receber `relative`: no CSS do
  // Tailwind o `relative` vence e a capa voltava ao fluxo, esticando o banner.
  const position = className?.split(/\s+/).includes('absolute') ? '' : 'relative';
  if (url) {
    return (
      <span className={cx(position, 'block overflow-hidden bg-wine-950', className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" className="h-full w-full object-cover" />
      </span>
    );
  }
  // Sem capa: a paisagem da própria campanha (gerada pelo nome); faroeste no Som das Seis.
  return (
    <span
      className={cx(position, 'block overflow-hidden bg-wine-950', className)}
      aria-hidden="true"
    >
      {systemId === 'som-das-seis' ? (
        <FrontierScene seed={name} />
      ) : systemId === 'cyberpunk-red' ? (
        <NeonCityScene seed={name} />
      ) : (
        <ArcaneScene seed={name} />
      )}
    </span>
  );
}
