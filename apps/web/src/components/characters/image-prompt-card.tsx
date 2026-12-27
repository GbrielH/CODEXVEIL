'use client';

import { Check, Copy, ImageIcon, X } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

/**
 * Prompt opcional para uma IA de imagens: copiar ou ignorar. `variant="token"` é o do token do grid;
 * `title`, `help` e `children` trocam os textos (o cromo do Cyberpunk usa para editar a foto).
 */
export function ImagePromptCard({
  prompt,
  variant = 'portrait',
  title,
  help,
  children,
  onIgnore,
}: {
  prompt: string;
  variant?: 'portrait' | 'token';
  title?: string;
  help?: string;
  children?: ReactNode;
  onIgnore?: () => void;
}) {
  const headingId = useId();
  const [hidden, setHidden] = useState(false);
  const [copied, setCopied] = useState(false);
  if (hidden) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      className="flex flex-col gap-2 rounded-md border border-dashed border-line-strong p-4"
      aria-labelledby={headingId}
    >
      <div className="flex flex-wrap items-center gap-2">
        <ImageIcon className="h-4 w-4 text-fg-accent" aria-hidden="true" />
        <h3 id={headingId} className="eyebrow min-w-0 flex-1">
          {title ??
            (variant === 'token'
              ? 'Texto pronto para criar o token (opcional)'
              : 'Texto pronto para criar o retrato (opcional)')}
        </h3>
        <Button
          size="sm"
          variant="secondary"
          icon={
            copied ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )
          }
          onClick={() => void copy()}
        >
          {copied ? 'Copiado' : 'Copiar'}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          icon={<X className="h-4 w-4" aria-hidden="true" />}
          onClick={() => {
            setHidden(true);
            onIgnore?.();
          }}
        >
          Ignorar
        </Button>
      </div>
      <p className="text-xs text-fg-muted">
        {help ??
          (variant === 'token'
          ? 'Token é a imagem redonda do personagem no mapa. O Codexveil não desenha: numa IA de imagens (ChatGPT, Gemini…), anexe o retrato e cole este texto, que descreve o seu personagem. Depois envie o resultado aqui como imagem do mapa.'
          : 'O Codexveil não desenha. Este texto descreve o seu personagem a partir da ficha: copie, cole numa IA de imagens (ChatGPT, Gemini, Midjourney…) e depois envie a imagem como retrato. Se já tem uma imagem, pode ignorar.')}
      </p>
      {children}
      <textarea
        readOnly
        value={prompt}
        rows={6}
        className="w-full resize-y rounded-md border border-line bg-sunken p-3 text-sm text-fg-secondary"
        onFocus={(event) => event.currentTarget.select()}
      />
    </section>
  );
}
