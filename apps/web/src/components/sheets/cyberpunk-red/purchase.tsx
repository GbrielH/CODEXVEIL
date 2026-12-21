'use client';

import {
  CP_CHROME_WARNING,
  buyItem,
  chromeConfirmCopy,
  chromeLook,
  humanitySign,
  purchaseCost,
  withPieceSide,
  type CpCartLine,
  type CpCatalogItem,
  type CpChromeCheck,
  type CpCyberware,
  type CpQuality,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState, type ReactNode } from 'react';
import { useConfirm } from '@/components/ui/use-confirm';
import type { CpSheetApi } from './api';
import { ChromePromptCard } from './chrome-prompt';

/**
 * Compra de qualquer item do livro, usada pela aba Equipamento e pela aba Cromo: confirma implantes
 * com o que vai acontecer, desconta o dinheiro, aplica a Humanidade e já deixa instalado.
 */
export function usePurchase(api: CpSheetApi): {
  buy: (
    line: CpCartLine,
    item: Pick<CpCatalogItem, 'name'>,
    check: CpChromeCheck | null,
    options?: { quality?: CpQuality; free?: boolean },
  ) => Promise<void>;
  /** Diálogo de confirmação e, depois de instalar cromo visível, o prompt para a foto. */
  extras: ReactNode;
} {
  const [confirm, dialog] = useConfirm();
  const [installed, setInstalled] = useState<CpCyberware | null>(null);
  return {
    buy: (line, item, check, { quality = 'padrao', free = false } = {}) =>
      api.run(async () => {
        const { sheet, book } = api;
        const copy = chromeConfirmCopy(item.name, check);
        if (
          line.kind === 'cp_cyberware' &&
          !(await confirm({
            title: copy.title,
            description: (
              <div className="flex flex-col gap-2">
                {copy.warning ? <p className="font-medium text-fg-brand">{copy.warning}</p> : null}
                {check?.lines.length ? (
                  <ul className="list-disc pl-5">
                    {check.lines.map((text) => (
                      <li key={text}>{text}</li>
                    ))}
                  </ul>
                ) : null}
                {api.showHumanity || line.grade === 'medica' ? null : <p>{CP_CHROME_WARNING}</p>}
              </div>
            ),
            confirmLabel: copy.confirmLabel,
          }))
        )
          return;
        const cost = free ? 0 : purchaseCost(book, line, quality);
        if (cost > sheet.money) {
          api.notify(
            'warning',
            'Dinheiro insuficiente',
            `${item.name} custa ${cost.toLocaleString('pt-BR')}eb.`,
          );
          return;
        }
        const bought = await buyItem(
          line.kind === 'cp_cyberware' ? api.hiddenRoll : api.roll,
          sheet,
          book,
          line,
          quality,
          free,
        );
        if (!bought || !(await api.update(() => bought.sheet))) return;
        const before = new Set(sheet.cyberware.map((piece) => piece.id));
        const fresh = bought.sheet.cyberware.find(
          (piece) => !before.has(piece.id) && chromeLook(piece),
        );
        if (fresh) setInstalled(withPieceSide(bought.sheet, fresh));
        api.notify(
          'success',
          line.grade === 'medica' || free
            ? `${item.name} instalado`
            : `${item.name}: −${bought.cost.toLocaleString('pt-BR')}eb`,
          bought.humanity
            ? api.showHumanity
              ? `Humanidade −${bought.humanity}.`
              : humanitySign(bought.sheet).text
            : bought.sheet.cyberware.some((piece) => piece.humanityDice)
              ? 'Já está no seu corpo. O preço na mente aparece em "Como você se sente", no topo da ficha.'
              : undefined,
        );
      }),
    extras: (
      <>
        {dialog}
        {installed ? (
          <ChromePromptCard piece={installed} mode="add" onClose={() => setInstalled(null)} />
        ) : null}
      </>
    ),
  };
}
