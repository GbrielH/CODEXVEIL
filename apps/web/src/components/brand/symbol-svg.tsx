import { SYMBOL_VIEWBOX, defaultSymbolColors, systemSymbol, type SymbolShape } from '@codexveil/ui';
import { cx } from '@/lib/cx';

/** Desenha um símbolo em traço (`packages/ui/src/symbols.ts`) como SVG. */
export function SymbolSvg({
  shapes,
  className,
  title,
}: {
  shapes: readonly SymbolShape[];
  className?: string | undefined;
  title?: string | undefined;
}) {
  const color = (key: SymbolShape['fill']) => (key ? defaultSymbolColors[key] : 'none');
  return (
    <svg
      viewBox={SYMBOL_VIEWBOX}
      className={cx('shrink-0', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shapes.map((shape) => (
        <path
          key={shape.d}
          d={shape.d}
          fill={color(shape.fill)}
          stroke={color(shape.stroke)}
          strokeWidth={shape.stroke ? (shape.width ?? 2.5) : undefined}
        />
      ))}
    </svg>
  );
}

/** Símbolo próprio de cada sistema de RPG (arte original, sem logotipo oficial). */
export function SystemSymbol({
  systemId,
  className = 'h-10 w-10',
}: {
  systemId: string;
  className?: string;
}) {
  return <SymbolSvg shapes={systemSymbol(systemId)} className={className} />;
}
