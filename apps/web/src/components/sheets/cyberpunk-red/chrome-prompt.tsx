'use client';

import {
  chromeImagePath,
  chromeQuickPrompt,
  type CpCyberware,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { ImagePromptCard } from '@/components/characters/image-prompt-card';

/**
 * Prompt rápido para editar a foto atual com um cromo que aparece por fora: pôr (ao instalar) ou
 * tirar (ao remover). Editar sobre a foto mantém o mesmo personagem.
 */
export function ChromePromptCard({
  piece,
  mode,
  onClose,
}: {
  piece: Pick<CpCyberware, 'key' | 'name'>;
  mode: 'add' | 'remove';
  onClose?: () => void;
}) {
  const prompt = chromeQuickPrompt(piece, mode);
  if (!prompt) return null;
  const image = chromeImagePath(piece.key);
  return (
    <ImagePromptCard
      key={`${piece.key}-${mode}`}
      prompt={prompt}
      title={
        mode === 'add'
          ? `${piece.name} aparece na foto (opcional)`
          : `${piece.name} saiu: atualizar a foto (opcional)`
      }
      help={
        mode === 'add'
          ? 'Numa IA de imagens, anexe a foto atual do personagem e cole este texto: ela edita a foto e mantém o mesmo rosto. Depois envie o resultado como retrato.'
          : 'Numa IA de imagens, anexe a foto atual e cole este texto para tirar o implante. Depois envie o resultado como retrato.'
      }
      onIgnore={onClose}
    >
      {mode === 'add' && image ? (
        <a
          href={image}
          download
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-3 self-start text-sm text-fg-accent underline-offset-2 hover:underline"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- imagem estática */}
          <img
            src={image}
            alt=""
            width={48}
            height={48}
            className="h-12 w-12 rounded-md bg-black"
          />
          Baixar a imagem do implante para anexar junto (opcional)
        </a>
      ) : null}
    </ImagePromptCard>
  );
}
