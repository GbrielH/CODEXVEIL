import { CP_GLOSSARY, type CpGlossaryKey } from '@codexveil/rpg-systems/cyberpunk-red';
import { cx } from '@/lib/cx';

/** Termos do jogo explicados em uma linha (fonte única em `help.ts`, a mesma do app). */
export function CpGlossary({
  terms,
  title = 'O que significam estes termos?',
  open = false,
  className,
}: {
  terms: readonly CpGlossaryKey[];
  title?: string;
  open?: boolean;
  className?: string;
}) {
  return (
    <details
      open={open}
      className={cx('rounded-md border border-line bg-sunken px-4 py-3 text-sm', className)}
    >
      <summary className="cursor-pointer font-medium text-fg">{title}</summary>
      <ul className="mt-2 flex flex-col gap-1.5 text-fg-secondary">
        {terms.map((key) => {
          const [term, ...rest] = CP_GLOSSARY[key].split(': ');
          return (
            <li key={key}>
              <strong className="text-fg">{term}:</strong> {rest.join(': ')}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
