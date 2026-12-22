import type { MapWeather } from '@codexveil/domain';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { cx } from '@/lib/cx';

/** Tempo até o clima antigo sumir de vez (o CSS `.weather-part` leva 7 s). */
const GONE_MS = 7_500;

interface WeatherLayerProps {
  weather: MapWeather;
  cols: number;
  rows: number;
  uid: string;
}

/**
 * Clima sobre o mapa, em unidades da grade (1 = um quadrado). Padrões SVG animados: baratos de
 * desenhar e sem atrapalhar os cliques (pointer-events: none). Quem pede menos movimento não vê a
 * camada (CSS `.map-weather` em globals.css).
 *
 * Quando o mestre muda o clima, ele não troca de repente: o antigo se desfaz enquanto o novo se
 * forma aos poucos, primeiro a luz, depois os flocos ao longe e por fim os de perto. Quem abre o
 * mapa com o clima já ligado o vê inteiro.
 */
export function WeatherLayer({ weather, ...area }: WeatherLayerProps) {
  const [scenes, setScenes] = useState<{ key: number; weather: MapWeather }[]>([
    { key: 0, weather },
  ]);
  const current = scenes.at(-1)!;
  // Mudou: o anterior fica atrás, sumindo. No máximo dois, se o mestre trocar várias vezes.
  if (current.weather !== weather)
    setScenes([...scenes.slice(-2), { key: current.key + 1, weather }]);
  useEffect(() => {
    if (scenes.length < 2) return;
    const timer = window.setTimeout(() => setScenes((list) => list.slice(-1)), GONE_MS);
    return () => window.clearTimeout(timer);
  }, [scenes]);
  return scenes.map((scene) => (
    <g
      key={scene.key}
      data-clima={scene.weather}
      className={cx(
        scene.key > 0 && 'weather-forming',
        scene.key !== current.key && 'weather-leaving',
      )}
    >
      <WeatherScene {...area} weather={scene.weather} uid={`${area.uid}-${scene.key}`} />
    </g>
  ));
}

function WeatherScene({ weather, cols, rows, uid }: WeatherLayerProps) {
  if (weather === 'none') return null;
  const id = (name: string) => `clima-${uid}-${name}`;
  const rect = (fill: string, opacity = 1) => (
    <rect x={0} y={0} width={cols} height={rows} fill={fill} opacity={opacity} />
  );

  /** Uma parte do clima, que começa a se formar `delay` segundos depois da mudança. */
  const part = (delay: number, children: ReactNode, key?: number) => (
    <g
      key={key}
      className="weather-part"
      style={{ '--weather-delay': `${delay}s` } as CSSProperties}
    >
      {children}
    </g>
  );

  if (weather === 'rain' || weather === 'storm') {
    const heavy = weather === 'storm';
    return (
      <g className="map-weather" style={{ pointerEvents: 'none' }} aria-hidden="true">
        <defs>
          <pattern
            id={id('chuva')}
            width={1.3}
            height={2.6}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(12)"
          >
            <line
              x1={0.2}
              y1={0}
              x2={0.2}
              y2={0.7}
              stroke="#bcd6ff"
              strokeWidth={0.035}
              opacity={0.55}
            />
            <line
              x1={0.85}
              y1={1.3}
              x2={0.85}
              y2={1.9}
              stroke="#bcd6ff"
              strokeWidth={0.03}
              opacity={0.45}
            />
            <animateTransform
              attributeName="patternTransform"
              type="translate"
              from="0 0"
              to="0 2.6"
              dur={heavy ? '0.35s' : '0.6s'}
              repeatCount="indefinite"
              additive="sum"
            />
          </pattern>
        </defs>
        {part(0, rect('#0b1424', heavy ? 0.28 : 0.15))}
        {part(1.5, rect(`url(#${id('chuva')})`))}
        {heavy
          ? part(
              4,
              // Relâmpago: um clarão curto a cada poucos segundos.
              <rect x={0} y={0} width={cols} height={rows} fill="#e8f0ff" opacity={0}>
                <animate
                  attributeName="opacity"
                  values="0;0;0.55;0;0.3;0;0"
                  keyTimes="0;0.8;0.81;0.83;0.85;0.87;1"
                  dur="7s"
                  repeatCount="indefinite"
                />
              </rect>,
            )
          : null}
      </g>
    );
  }

  if (weather === 'snow' || weather === 'ash') {
    const snow = weather === 'snow';
    const color = snow ? '#ffffff' : '#3a3330';
    return (
      <g className="map-weather" style={{ pointerEvents: 'none' }} aria-hidden="true">
        <defs>
          {[
            { name: 'perto', size: 3, r: 0.09, dur: '9s' },
            { name: 'longe', size: 2.2, r: 0.05, dur: '14s' },
          ].map((layer) => (
            <pattern
              key={layer.name}
              id={id(layer.name)}
              width={layer.size}
              height={layer.size}
              patternUnits="userSpaceOnUse"
            >
              <circle
                cx={layer.size * 0.2}
                cy={layer.size * 0.3}
                r={layer.r}
                fill={color}
                opacity={0.8}
              />
              <circle
                cx={layer.size * 0.7}
                cy={layer.size * 0.8}
                r={layer.r * 0.8}
                fill={color}
                opacity={0.6}
              />
              <circle
                cx={layer.size * 0.55}
                cy={layer.size * 0.15}
                r={layer.r * 0.6}
                fill={color}
                opacity={0.7}
              />
              <animateTransform
                attributeName="patternTransform"
                type="translate"
                from="0 0"
                to={`${layer.size / 2} ${layer.size}`}
                dur={layer.dur}
                repeatCount="indefinite"
              />
            </pattern>
          ))}
        </defs>
        {part(0, rect(snow ? '#dfeaff' : '#5a1e08', snow ? 0.1 : 0.18))}
        {part(1, rect(`url(#${id('longe')})`))}
        {part(4, rect(`url(#${id('perto')})`))}
      </g>
    );
  }

  // Neblina: bancos de névoa largos e borrados, passando devagar.
  return (
    <g className="map-weather" style={{ pointerEvents: 'none' }} aria-hidden="true">
      <defs>
        <filter id={id('borrao')} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={1.2} />
        </filter>
      </defs>
      {part(0, rect('#cfd6dc', 0.12))}
      <g filter={`url(#${id('borrao')})`} opacity={0.55}>
        {[0.2, 0.5, 0.8].map((at, index) =>
          part(
            1 + index * 2,
            <ellipse
              cx={cols * at}
              cy={rows * (0.25 + index * 0.25)}
              rx={cols * 0.35}
              ry={rows * 0.12}
              fill="#e6ebef"
            >
              <animateTransform
                attributeName="transform"
                type="translate"
                values={`${-cols * 0.15} 0; ${cols * 0.15} 0; ${-cols * 0.15} 0`}
                dur={`${26 + index * 9}s`}
                repeatCount="indefinite"
              />
            </ellipse>,
            at,
          ),
        )}
      </g>
    </g>
  );
}
