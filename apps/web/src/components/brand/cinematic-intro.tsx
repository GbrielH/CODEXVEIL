'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { MOTION_STORAGE_KEY } from '@/lib/motion';
import { Emblem } from './emblem';

/** Marca no navegador: a abertura roda só na primeira visita (e nunca com efeitos leves ou desligados). */
export const INTRO_STORAGE_KEY = 'codexveil:abertura';
const DURATION_MS = 5600;
const EXIT_MS = 700;

/**
 * Roda antes da página aparecer (no <head>): quem já viu a abertura neste navegador, ou pede menos
 * movimento (no sistema ou nos efeitos do perfil), nem chega a vê-la (sem piscar). Quem já está com
 * a conta aberta também não: não é a primeira visita, mesmo que o navegador tenha limpado a marca
 * (o Safari apaga o armazenamento do site depois de sete dias sem visita).
 */
const SEEN_COOKIE = 'codexveil-abertura';

export const INTRO_HEAD_SCRIPT = `try{var m=localStorage.getItem('${MOTION_STORAGE_KEY}');if(m)document.documentElement.dataset.motion=m;if(m==='reduce'||m==='light'||localStorage.getItem('${INTRO_STORAGE_KEY}')||sessionStorage.getItem('${INTRO_STORAGE_KEY}')||/(^|; )(${SEEN_COOKIE}=1|sb-[^=]+-auth-token)/.test(document.cookie)||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.dataset.intro='off'}catch(e){document.documentElement.dataset.intro='off'}`;

const TITLE = 'CODEXVEIL';

/** Brasas com posições fixas (servidor e navegador desenham igual). */
const EMBERS = Array.from({ length: 26 }, (_, index) => ({
  left: (index * 37 + 11) % 100,
  size: 2 + ((index * 7) % 4),
  delay: ((index * 13) % 30) / 10,
  duration: 2.6 + ((index * 17) % 20) / 10,
  drift: ((index * 29) % 80) - 40,
}));

/** Runas do círculo de invocação. */
const RUNES = [
  'M-4 -6 L4 6 M4 -6 L-4 6',
  'M0 -7 V7 M-5 -2 L0 -7 L5 -2',
  'M-5 -6 H5 L-5 6 H5',
  'M0 -7 L5 0 L0 7 L-5 0 Z',
  'M-5 -6 V6 M-5 0 H4 M4 -6 V6',
  'M0 -7 V7 M-5 4 L0 -1 L5 4',
];

/**
 * Abertura de cinema do site: faixas de cinema, brasas, um círculo de invocação que se desenha,
 * um d20 que gira, cai e crava no 20 com um clarão, o nome forjado letra a letra e o véu que se
 * abre. Só na primeira visita; dá para pular (botão, Esc ou clique).
 */
export function CinematicIntro() {
  const [phase, setPhase] = useState<'playing' | 'leaving' | 'done'>('playing');

  useEffect(() => {
    // Já vista neste navegador (ou movimento reduzido): o CSS a esconde (`data-intro="off"`).
    if (document.documentElement.dataset.intro === 'off') {
      // Sai da página de vez: só o CSS não basta se o React redesenhar o <html>.
      const gone = window.setTimeout(() => setPhase('done'), 0);
      return () => window.clearTimeout(gone);
    }
    try {
      document.cookie = `${SEEN_COOKIE}=1; path=/; max-age=34560000; samesite=lax`;
      localStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // Sem armazenamento: a abertura pode repetir ao recarregar.
    }
    const leave = window.setTimeout(() => setPhase('leaving'), DURATION_MS - EXIT_MS);
    const done = window.setTimeout(() => setPhase('done'), DURATION_MS);
    const skip = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') setPhase('leaving');
    };
    window.addEventListener('keydown', skip);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(done);
      window.removeEventListener('keydown', skip);
    };
  }, []);

  useEffect(() => {
    if (phase !== 'leaving') return;
    const timer = window.setTimeout(() => setPhase('done'), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      className={`cinema-intro${phase === 'leaving' ? ' is-leaving' : ''}`}
      onClick={() => setPhase('leaving')}
    >
      {/* O véu: duas metades que se abrem no fim. */}
      <div className="cinema-veil cinema-veil-left" aria-hidden="true" />
      <div className="cinema-veil cinema-veil-right" aria-hidden="true" />

      <div className="cinema-stage" aria-hidden="true">
        {EMBERS.map((ember, index) => (
          <span
            key={index}
            className="cinema-ember"
            style={
              {
                left: `${ember.left}%`,
                width: ember.size,
                height: ember.size,
                animationDelay: `${ember.delay}s`,
                animationDuration: `${ember.duration}s`,
                '--drift': `${ember.drift}px`,
              } as CSSProperties
            }
          />
        ))}

        <svg className="cinema-circle" viewBox="-200 -200 400 400">
          <defs>
            <radialGradient id="cinema-glow">
              <stop offset="0" stopColor="#8a5cff" stopOpacity="0.55" />
              <stop offset="0.55" stopColor="#6b3bc6" stopOpacity="0.15" />
              <stop offset="1" stopColor="#6b3bc6" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle r="190" fill="url(#cinema-glow)" className="cinema-circle-glow" />
          <g className="cinema-ring cinema-ring-outer">
            <circle r="172" pathLength={1} />
            <circle r="150" pathLength={1} />
            {Array.from({ length: 24 }, (_, index) => (
              <g key={index} transform={`rotate(${index * 15}) translate(0 -161) scale(1.1)`}>
                <path
                  d={RUNES[index % RUNES.length]}
                  className="cinema-rune"
                  style={{ animationDelay: `${0.9 + index * 0.03}s` }}
                />
              </g>
            ))}
          </g>
          <g className="cinema-ring cinema-ring-inner">
            <circle r="118" pathLength={1} />
            <polygon points="0,-118 102,59 -102,59" pathLength={1} />
            <polygon points="0,118 102,-59 -102,-59" pathLength={1} />
          </g>
        </svg>

        {/* O d20: gira, cai e crava no 20. */}
        <svg className="cinema-d20" viewBox="-110 -110 220 220">
          <g className="cinema-d20-body">
            <polygon
              points="0,-100 87,-50 87,50 0,100 -87,50 -87,-50"
              className="cinema-d20-face"
            />
            <polygon points="0,-56 49,28 -49,28" className="cinema-d20-top" />
            <path
              d="M0 -100 L0 -56 M87 -50 L0 -56 M87 -50 L49 28 M87 50 L49 28 M0 100 L49 28 M0 100 L-49 28 M-87 50 L-49 28 M-87 -50 L-49 28 M-87 -50 L0 -56"
              className="cinema-d20-edges"
            />
            <text x="0" y="12" textAnchor="middle" className="cinema-d20-number">
              20
            </text>
          </g>
        </svg>
        <span className="cinema-flash" />
        <span className="cinema-shockwave" />

        <div className="cinema-title">
          <Emblem className="cinema-emblem" />
          <p className="cinema-name">
            {TITLE.split('').map((letter, index) => (
              <span key={index} style={{ animationDelay: `${2.75 + index * 0.07}s` }}>
                {letter}
              </span>
            ))}
          </p>
          <p className="cinema-tagline">Toda lenda começa com uma rolagem</p>
        </div>
      </div>

      {/* Faixas de cinema. */}
      <div className="cinema-bar cinema-bar-top" aria-hidden="true" />
      <div className="cinema-bar cinema-bar-bottom" aria-hidden="true" />

      <button
        type="button"
        className="cinema-skip"
        onClick={(event) => {
          event.stopPropagation();
          setPhase('leaving');
        }}
      >
        Pular abertura ›
      </button>
    </div>
  );
}
