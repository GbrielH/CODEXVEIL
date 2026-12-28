import { AURA_ART, campaignAuraFor, type CampaignAuraId } from '@codexveil/ui';
import type { CSSProperties, ReactNode } from 'react';
import { cx } from '@/lib/cx';
import './campaign-aura.css';

/** Número da peça, um ponto espalhado (0 a 59) e um resto (0 a 2) para o CSS variar cada uma. */
const step = (n: number) => ({ '--n': n, '--p': (n * 37 + 7) % 60, '--m': n % 3 }) as CSSProperties;
const times = (count: number) => Array.from({ length: count }, (_, index) => index);

/** Desenho em SVG com contorno escuro por baixo, para aparecer em capa clara e em capa escura. */
function Art({ d, box, className }: { d: string; box: string; className?: string }) {
  return (
    <svg viewBox={box} className={cx('aura-art', className)}>
      <path className="aura-under" d={d} />
      <path d={d} />
    </svg>
  );
}

/** As peças de cada efeito; o movimento está todo no CSS. */
const PIECES: Record<Exclude<CampaignAuraId, 'glitch'>, () => ReactNode> = {
  dragao: () => (
    <>
      <span className="aura-circle">
        <Art box="0 0 200 200" d={AURA_ART.runeRing} className="aura-ring" />
        <Art box="0 0 200 200" d={AURA_ART.runeStar} className="aura-star" />
        <span className="aura-orbit">
          {AURA_ART.runes.map((d, n) => (
            <i key={n} className="aura-orbit-rune" style={step(n)}>
              <Art box="0 0 24 24" d={d} />
            </i>
          ))}
        </span>
      </span>
      {times(5).map((n) => (
        <i key={n} className="aura-rune" style={step(n)}>
          <Art box="0 0 24 24" d={AURA_ART.runes[(n * 3 + 1) % 8] ?? ''} />
        </i>
      ))}
      {times(4).map((n) => (
        <i key={n} className="aura-ember" style={step(n)} />
      ))}
    </>
  ),
  tempestade: () => (
    <>
      <span className="aura-flash" />
      {AURA_ART.bolts.map((d, n) => (
        <Art key={n} box="0 0 100 200" d={d} className={`aura-bolt aura-bolt-${n + 1}`} />
      ))}
      <span className="aura-cloud aura-cloud-back" />
      <span className="aura-cloud" />
      {times(7).map((n) => (
        <i key={n} className="aura-rain" style={step(n)} />
      ))}
    </>
  ),
  mutacao: () => (
    <>
      {['aura-vine', 'aura-vine aura-vine-main'].map((className) => (
        <span key={className} className={className}>
          <Art box="0 0 200 120" d={AURA_ART.tendrils} />
          <Art box="0 0 200 120" d={AURA_ART.tendrilBuds} className="aura-buds" />
        </span>
      ))}
      {times(4).map((n) => (
        <i key={n} className="aura-cell" style={step(n)} />
      ))}
      {times(6).map((n) => (
        <i key={n} className="aura-spore" style={step(n)} />
      ))}
    </>
  ),
  anomalia: () => (
    <>
      <span className="aura-rift">
        {times(3).map((n) => (
          <i key={n} className="aura-wave" style={step(n)}>
            <Art box="0 0 100 100" d={AURA_ART.triangle} />
          </i>
        ))}
        <svg viewBox="0 0 100 100" className="aura-impossible">
          {AURA_ART.impossible.map((d) => (
            <path key={d} d={d} />
          ))}
        </svg>
      </span>
      {times(5).map((n) => (
        <i key={n} className="aura-shard" style={step(n)} />
      ))}
    </>
  ),
  vela: () => (
    <>
      <span className="aura-shade" />
      {AURA_ART.sigils.map((d, n) => (
        <i key={n} className="aura-sigil" style={step(n)}>
          <Art box="0 0 48 48" d={d} />
        </i>
      ))}
      <span className="aura-candles">
        <span className="aura-halo" />
        {times(3).map((n) => (
          <i key={n} className="aura-candle" style={step(n)}>
            <svg viewBox="0 0 20 30" className="aura-flame">
              <path d={AURA_ART.flame} />
              <path className="aura-flame-core" d={AURA_ART.flameCore} />
            </svg>
            <svg viewBox="0 0 40 80" className="aura-wax">
              <path className="aura-wick" d={AURA_ART.wick} />
              <path d={AURA_ART.candle} />
            </svg>
          </i>
        ))}
      </span>
    </>
  ),
  poeira: () => (
    <>
      <span className="aura-sun">
        <svg viewBox="0 0 200 200" className="aura-rays">
          <path d={AURA_ART.sunRays} />
        </svg>
        <svg viewBox="0 0 200 200" className="aura-disc">
          <path d={AURA_ART.sunDisc} />
        </svg>
      </span>
      <svg viewBox="0 0 400 60" className="aura-dunes" preserveAspectRatio="none">
        <path d={AURA_ART.dunes} />
      </svg>
      {times(7).map((n) => (
        <i key={n} className="aura-sand" style={step(n)} />
      ))}
      <span className="aura-weed">
        <Art box="0 0 48 48" d={AURA_ART.tumbleweed} />
      </span>
    </>
  ),
};

/** As fatias são cópias da capa em ciano e em vermelho, uma para cada lado. */
function Glitch({ cover }: { cover?: ReactNode }) {
  return (
    <>
      {cover ? (
        <span className="aura-slices">
          <i className="aura-channel">{cover}</i>
          <i className="aura-channel aura-channel-red">{cover}</i>
        </span>
      ) : null}
      <span className="aura-scanlines" />
      <span className="aura-sweep" />
      {times(5).map((n) => (
        <i key={n} className="aura-block" style={step(n)} />
      ))}
      <i className="aura-corner" />
      <i className="aura-corner aura-corner-end" />
    </>
  );
}

/**
 * Efeito animado por cima da capa e atrás do texto: o que o mestre escolheu ou, sem escolha, o do
 * sistema da campanha. `cover` é a própria capa, que o "Sinal corrompido" repete em fatias.
 */
export function CampaignAura({
  aura,
  systemId,
  cover,
}: {
  aura: string | null;
  systemId: string;
  cover?: ReactNode;
}) {
  const chosen = campaignAuraFor(aura, systemId);
  if (!chosen) return null;
  return (
    <span
      aria-hidden="true"
      className={`campaign-aura aura-${chosen.id}`}
      style={{ '--aura-a': chosen.colors[0], '--aura-b': chosen.colors[1] } as CSSProperties}
    >
      {chosen.id === 'glitch' ? <Glitch cover={cover} /> : PIECES[chosen.id]()}
    </span>
  );
}
