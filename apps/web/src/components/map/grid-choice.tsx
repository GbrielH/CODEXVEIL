import { cx } from '@/lib/cx';

export type GridOption = 'grid' | 'livre' | 'nenhum';

const OPTIONS: Record<GridOption, { title: string; text: string }> = {
  grid: {
    title: 'Com grid',
    text: 'A imagem fica sob quadradinhos de 1,5 m: dá para medir, contar movimento e ver o limite do turno.',
  },
  livre: {
    title: 'Sem grid',
    text: 'Só a imagem, cheia na tela, sem linhas. Bom para foto, visão 3D ou cena de clima. Os tokens continuam livres.',
  },
  nenhum: {
    title: 'Sem mapa por enquanto',
    text: 'Só o roteiro. Dá para criar o mapa depois, na aba Mapa.',
  },
};

/** Desenho pequeno do que cada opção faz com a mesma imagem. */
function Preview({ option }: { option: GridOption }) {
  return (
    <svg viewBox="0 0 120 64" className="h-auto w-full rounded" aria-hidden="true">
      {option === 'nenhum' ? (
        <>
          <rect width="120" height="64" fill="#1d1a22" />
          {[14, 24, 34, 44].map((y, index) => (
            <rect
              key={y}
              x="22"
              y={y}
              width={[60, 76, 70, 44][index]}
              height="4"
              rx="2"
              fill="#5b5466"
            />
          ))}
        </>
      ) : (
        <>
          <rect width="120" height="64" fill="#26324a" />
          <circle cx="92" cy="16" r="8" fill="#e8c26a" />
          <path d="M0 64 28 30l18 18 22-30 52 46z" fill="#3f5a52" />
          <path d="M0 64 40 46l40 10 40-8v16z" fill="#55705a" />
          {option === 'grid' ? (
            <path
              d={[
                ...Array.from({ length: 9 }, (_, index) => `M${(index + 1) * 12} 0V64`),
                ...Array.from({ length: 5 }, (_, index) => `M0 ${(index + 1) * 12}H120`),
              ].join('')}
              stroke="rgba(255,255,255,0.5)"
              strokeWidth="0.8"
            />
          ) : null}
          <circle cx="42" cy="42" r="5" fill="#b3324a" stroke="#fff" strokeWidth="1" />
        </>
      )}
    </svg>
  );
}

/**
 * Escolha obrigatória do grid ao criar mapa ou sessão: nenhuma opção vem marcada, e cada uma mostra
 * o que faz. `name` faz a escolha ir junto num formulário.
 */
export function GridChoice({
  id,
  name,
  value,
  onChange,
  allowNone = false,
  legend = 'O mapa tem quadradinhos (grid)?',
  error,
}: {
  id: string;
  name?: string;
  value: GridOption | null;
  onChange: (value: GridOption) => void;
  allowNone?: boolean;
  legend?: string;
  error?: string | undefined;
}) {
  const options: GridOption[] = allowNone ? ['grid', 'livre', 'nenhum'] : ['grid', 'livre'];
  return (
    <fieldset aria-describedby={error ? `${id}-erro` : undefined}>
      <legend className="mb-2 text-sm font-medium text-fg">
        {legend} <span className="text-fg-brand">*</span>
      </legend>
      <div className={cx('grid gap-3', allowNone ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
        {options.map((option) => (
          <label
            key={option}
            className={cx(
              'flex cursor-pointer flex-col gap-2 rounded-lg border p-3 transition-colors focus-within:outline-2 focus-within:outline-parchment-300',
              value === option
                ? 'border-wine-400 bg-hover'
                : 'border-line hover:border-line-strong',
            )}
          >
            <Preview option={option} />
            <span className="flex items-center gap-2 text-sm font-semibold text-fg">
              <input
                type="radio"
                name={name ?? id}
                value={option}
                checked={value === option}
                onChange={() => onChange(option)}
                className="accent-wine-500"
              />
              {OPTIONS[option].title}
            </span>
            <span className="text-xs text-fg-secondary">{OPTIONS[option].text}</span>
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${id}-erro`} className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
