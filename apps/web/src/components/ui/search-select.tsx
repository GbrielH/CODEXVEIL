'use client';

import { useState } from 'react';

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/**
 * Lista fechada com busca: o campo de cima filtra, a lista de baixo escolhe. Valor antigo fora da
 * lista continua aparecendo (marcado), para não sumir de fichas já preenchidas.
 */
export function SearchSelect({
  label,
  value,
  options,
  onChange,
  placeholder = 'Escolha',
  className = 'w-56',
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [query, setQuery] = useState('');
  const shown = options.filter((option) => plain(option).includes(plain(query.trim())));
  const legacy = value && !options.includes(value) ? value : '';
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <input
        type="search"
        aria-label={`Buscar ${label}`}
        placeholder="Buscar…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="h-8 rounded-md border border-line-strong bg-sunken px-2 text-xs text-fg"
      />
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 rounded-md border border-line-strong bg-sunken px-2 text-sm text-fg"
      >
        <option value="" disabled>
          {shown.length ? placeholder : 'Nada encontrado'}
        </option>
        {legacy ? <option value={legacy}>{legacy} (anterior)</option> : null}
        {value && !legacy && !shown.includes(value) ? <option value={value}>{value}</option> : null}
        {shown.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}
