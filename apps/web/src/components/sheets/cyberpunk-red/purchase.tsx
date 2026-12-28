'use client';

import {
  CP_CHROME_WARNING,
  buyItem,
  chromeConfirmCopy,
  chromeLook,
  humanitySign,
  purchaseCost,
  purchaseDetail,
  rebaseSheet,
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
 * Compra de qualquer item do livro, usada pela aba Equipamento e pela aba Cromo: confere o dinheiro,
 * mostra quanto vai sair e quanto sobra, e só depois do "sim" desconta, instala e aplica a Humanidade.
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
        const chrome = line.kind === 'cp_cyberware';
        const cost = free ? 0 : purchaseCost(book, line, quality);
        const eb = (value: number) => `${value.toLocaleString('pt-BR')}eb`;
        if (cost > sheet.money) {
          api.notify(
            'warning',
            'Dinheiro insuficiente',
            `${item.name} custa ${eb(cost)} e você tem ${eb(sheet.money)}. Nada foi cobrado.`,
          );
          return;
        }
        const choice = purchaseDetail(book, line);
        const chosen = choice?.options.find((option) => option.value === line.detail)?.label;
        const copy = chrome
          ? chromeConfirmCopy(item.name, check)
          : { title: `Comprar ${item.name}?`, warning: '', confirmLabel: 'Comprar' };
        if (
          (chrome || cost > 0) &&
          !(await confirm({
            title: copy.title,
            description: (
              <div className="flex flex-col gap-2">
                {choice && chosen ? (
                  <p>
                    {choice.label}: <strong className="text-fg">{chosen}</strong>.
                  </p>
                ) : null}
                {cost > 0 ? (
                  <p>
                    Custa <strong className="text-fg">{eb(cost)}</strong>, que saem do seu dinheiro
                    assim que você confirmar. Você tem {eb(sheet.money)} e fica com{' '}
                    {eb(sheet.money - cost)}.
                  </p>
                ) : null}
                {copy.warning ? <p className="font-medium text-fg-brand">{copy.warning}</p> : null}
                {check?.lines.length ? (
                  <ul className="list-disc pl-5">
                    {check.lines.map((text) => (
                      <li key={text}>{text}</li>
                    ))}
                  </ul>
                ) : null}
                {!chrome || api.showHumanity || line.grade === 'medica' ? null : (
                  <p>{CP_CHROME_WARNING}</p>
                )}
              </div>
            ),
            confirmLabel: cost > 0 ? `${copy.confirmLabel} por ${eb(cost)}` : copy.confirmLabel,
          }))
        )
          return;
        const bought = await buyItem(
          line.kind === 'cp_cyberware' ? api.hiddenRoll : api.roll,
          sheet,
          book,
          line,
          quality,
          free,
        );
        if (!bought) return;
        // A conta é feita sobre a ficha do momento: outra mudança pode ter entrado com a janela aberta.
        let left = sheet.money;
        const saved = await api.update((current) => {
          left = current.money;
          return bought.cost > left ? current : rebaseSheet(sheet, bought.sheet, current);
        });
        if (!saved) return;
        if (bought.cost > left) {
          api.notify(
            'warning',
            'Dinheiro insuficiente',
            `${item.name} custa ${eb(bought.cost)} e você tem ${eb(left)}. Nada foi cobrado.`,
          );
          return;
        }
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
