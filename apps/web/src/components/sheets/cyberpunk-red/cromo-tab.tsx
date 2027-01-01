'use client';

import {
  CP_BODY_REGIONS,
  CP_CHROME_TERMS,
  CP_MEDICAL_HELP,
  chromeKeyRegion,
  chromeRegion,
  chromeRegionCounts,
  chromeRoots,
  chromeSides,
  cyberwareIssues,
  optionsForHost,
  pieceSideLabel,
  slotsOf,
  slotsUsed,
  type CpBodyRegion,
  type CpCatalogItem,
  type CpCyberware,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Cpu } from 'lucide-react';
import { useId, useMemo, useRef, useState } from 'react';
import { CyberpunkCatalog } from '@/components/cyberpunk-red/catalog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { CheckboxField } from '@/components/ui/field';
import { useConfirm } from '@/components/ui/use-confirm';
import type { CpSheetApi } from './api';
import { BodyMap } from './body-map';
import { ChromePiece } from './chrome-piece';
import { ChromePromptCard } from './chrome-prompt';
import { HumanityCard } from './humanity-card';
import { usePurchase } from './purchase';

/**
 * Cromo: o corpo com cada implante no lugar dele, os espaços de cada peça e a loja de implantes.
 * O jogador vê o que instalou, nunca quanto ainda aguenta; a Humanidade em números (e os botões de
 * perder e recuperar) é só da vista do mestre.
 */
export function CromoTab({ api }: { api: CpSheetApi }) {
  const id = useId();
  const { sheet, book, canPlay, busy, showHumanity } = api;
  const [region, setRegion] = useState<CpBodyRegion | 'all'>('all');
  const [photo, setPhoto] = useState<{ piece: CpCyberware; mode: 'add' | 'remove' } | null>(null);
  /** Loja aberta: a região escolhida (ou tudo), ou um espaço de uma peça. */
  const [shop, setShop] = useState<{ host?: string } | null>(null);
  // NPC costuma não ter dinheiro: para o mestre, a loja já abre sem cobrar em vez de toda travada.
  const [free, setFree] = useState(showHumanity && sheet.money === 0);
  const shopRef = useRef<HTMLDivElement>(null);
  const [confirm, confirmDialog] = useConfirm();
  const purchase = usePurchase(api);
  const issues = cyberwareIssues(sheet);
  const counts = chromeRegionCounts(sheet);
  const sides = chromeSides(sheet);
  const total = sheet.cyberware.length;
  const roots = chromeRoots(sheet);
  const regionInfo = region === 'all' ? null : CP_BODY_REGIONS.find((item) => item.id === region);
  const pieces =
    region === 'all' ? roots : roots.filter((piece) => chromeRegion(sheet, piece) === region);
  const host = shop?.host ? sheet.cyberware.find((piece) => piece.id === shop.host) : undefined;
  const hosted = Boolean(host);
  const hostSide = host ? pieceSideLabel(sheet, host) : '';
  const fits = host
    ? optionsForHost(book, sheet, host.id)
        .map((item) => item.key)
        .join('|')
    : '';
  // Função estável: a loja só refaz a lista quando a região ou a peça mudam.
  const filter = useMemo(() => {
    const keys = new Set(fits.split('|'));
    return (item: CpCatalogItem) =>
      item.kind === 'cp_cyberware' &&
      (hosted
        ? keys.has(item.key)
        : region === 'all' ||
          chromeKeyRegion(item.key, item.group.replace(/^cyber-/, '')) === region);
  }, [fits, region, hosted]);
  const openShop = (next: { host?: string }) => {
    setShop(next);
    window.setTimeout(
      () => shopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      50,
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {confirmDialog}
      {purchase.extras}
      {issues.length ? (
        <Alert tone="warning" title="Instalação incompleta">
          <ul className="list-disc pl-4">
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </Alert>
      ) : null}
      <Card ornate>
        <CardHeader
          icon={<Cpu className="h-5 w-5" aria-hidden="true" />}
          title={`Seu cromo: ${total} ${total === 1 ? 'peça' : 'peças'}`}
          description={`${CP_CHROME_TERMS} Toque numa região do corpo, depois numa peça, depois nos slots dela: as opções aparecem dentro da peça em que estão.`}
          action={
            book.cyberware.length ? (
              <Button
                size="sm"
                variant={shop && !host ? 'ghost' : 'primary'}
                onClick={() => (shop && !host ? setShop(null) : openShop({}))}
              >
                {shop && !host
                  ? 'Fechar a loja'
                  : regionInfo
                    ? `Comprar para: ${regionInfo.label}`
                    : 'Comprar implantes'}
              </Button>
            ) : undefined
          }
        />
        {photo ? (
          <div className="mb-4">
            <ChromePromptCard
              piece={photo.piece}
              mode={photo.mode}
              onClose={() => setPhoto(null)}
            />
          </div>
        ) : null}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className="@container min-w-0">
            <BodyMap counts={counts} sides={sides} selected={region} onSelect={setRegion} />
          </div>
          <section aria-live="polite" className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={region === 'all' ? 'primary' : 'ghost'}
                aria-pressed={region === 'all'}
                onClick={() => setRegion('all')}
              >
                Corpo todo ({total})
              </Button>
              {regionInfo ? <h3 className="text-base">{regionInfo.label}</h3> : null}
            </div>
            {regionInfo ? <p className="text-xs text-fg-muted">{regionInfo.hint}</p> : null}
            {!pieces.length ? (
              <p className="text-sm text-fg-muted">
                {total
                  ? 'Nada instalado aqui.'
                  : 'Nenhum implante ainda. Seu corpo ainda é todo seu.'}
              </p>
            ) : null}
            <ul className="flex flex-col gap-2">
              {pieces.map((piece) => (
                <li key={piece.id}>
                  <ChromePiece
                    api={api}
                    piece={piece}
                    where={
                      region === 'all'
                        ? CP_BODY_REGIONS.find((item) => item.id === chromeRegion(sheet, piece))
                            ?.label
                        : undefined
                    }
                    confirm={confirm}
                    onPhoto={(shown, mode) => setPhoto({ piece: shown, mode })}
                    onPickSlot={(slot) => openShop({ host: slot.id })}
                  />
                </li>
              ))}
            </ul>
          </section>
        </div>
      </Card>
      {!book.cyberware.length ? (
        <Alert tone="info" title="Sem a loja de implantes">
          Os implantes à venda vêm do livro do Cyberpunk RED: a loja abre aqui quando ele estiver
          importado e liberado para esta ficha.
        </Alert>
      ) : null}
      {shop && (host || !shop.host) ? (
        <div ref={shopRef} className="scroll-mt-40">
          <Card>
            <CardHeader
              title={
                host
                  ? `Opções para ${host.name}${hostSide ? ` (${hostSide})` : ''}`
                  : regionInfo
                    ? `Loja de implantes: ${regionInfo.label}`
                    : 'Loja de implantes'
              }
              description={
                host
                  ? `Só o que cabe nesta peça. Slots ${slotsUsed(sheet, host.id)}/${slotsOf(sheet, host)} em uso. Ao instalar, o efeito já entra na ficha.`
                  : `Compra descontando do dinheiro (${sheet.money.toLocaleString('pt-BR')}eb) e já instala; o efeito entra na ficha sozinho. ${showHumanity ? 'A perda de Humanidade é rolada em segredo: só você vê.' : 'O preço na mente você sente, não vê.'}`
              }
              action={
                <Button size="sm" variant="ghost" onClick={() => setShop(null)}>
                  Fechar a loja
                </Button>
              }
            />
            <p className="mb-3 rounded-md border border-line bg-sunken px-3 py-2 text-xs text-fg-secondary">
              <strong className="text-fg">Comum ou médica?</strong> {CP_MEDICAL_HELP}
            </p>
            {showHumanity ? (
              <CheckboxField
                id={`${id}-free`}
                className="mb-3"
                label="Instalar sem cobrar dinheiro (mestre: a história pediu). A Humanidade continua sendo cobrada."
                checked={free}
                onChange={(event) => setFree(event.target.checked)}
              />
            ) : null}
            <CyberpunkCatalog
              key={host?.id ?? region}
              book={book}
              addLabel="Instalar"
              disabled={!canPlay || busy}
              showHumanity={showHumanity}
              {...(free ? {} : { limit: sheet.money })}
              sheet={sheet}
              gm={showHumanity}
              filter={filter}
              {...(host ? { host: host.id } : {})}
              hideTerms
              onAdd={(line, item, check) => void purchase.buy(line, item, check, { free })}
            />
          </Card>
        </div>
      ) : null}
      {showHumanity ? <HumanityCard api={api} /> : null}
    </div>
  );
}
