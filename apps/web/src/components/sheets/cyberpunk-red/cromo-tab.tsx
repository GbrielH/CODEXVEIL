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
  gmAdjustHumanity,
  humanityGmLine,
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
import { CheckboxField, TextField } from '@/components/ui/field';
import { useConfirm } from '@/components/ui/use-confirm';
import { SavedNumber, type CpSheetApi } from './api';
import { BodyMap } from './body-map';
import { ChromePiece } from './chrome-piece';
import { ChromePromptCard } from './chrome-prompt';
import { usePurchase } from './purchase';

/**
 * Cromo: o corpo com cada implante no lugar dele, os espaços de cada peça e a loja de implantes.
 * O jogador vê o que instalou, nunca quanto ainda aguenta; a Humanidade em números (e os botões de
 * perder e recuperar) é só da vista do mestre.
 */
export function CromoTab({ api }: { api: CpSheetApi }) {
  const id = useId();
  const { sheet, derived, book, canPlay, busy, showHumanity } = api;
  const [amount, setAmount] = useState(1);
  const [reason, setReason] = useState('');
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
  // Todo ajuste do mestre passa pelo registro com motivo obrigatório, para a mesa saber o que mudou.
  const adjustHumanity = (change: { current?: number; max?: number }) =>
    void api.run(async () => {
      if (await api.update((current) => gmAdjustHumanity(current, { ...change, reason })))
        setReason('');
    });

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
          <BodyMap counts={counts} sides={sides} selected={region} onSelect={setRegion} />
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
      {showHumanity ? (
        <Card>
          <CardHeader
            title={`Humanidade (só o mestre vê): ${humanityGmLine(sheet)}`}
            description="Vista do mestre: o jogador nunca vê estes números, só a frase no topo da ficha. O painel com o grupo inteiro fica na aba Jogo da campanha, no botão Humanidade."
          />
          <TextField
            id={`${id}-reason`}
            label="Motivo do ajuste (obrigatório, vai para o registro)"
            value={reason}
            maxLength={200}
            placeholder="Ex.: trauma na cena do porto"
            onChange={(event) => setReason(event.target.value)}
            disabled={!canPlay}
            fieldClassName="mb-3"
          />
          {!reason.trim() ? (
            <p className="mb-3 text-xs text-fg-muted">
              Escreva o motivo para liberar os botões de ajuste.
            </p>
          ) : null}
          <div className="flex flex-wrap items-end gap-3">
            <SavedNumber
              id={`${id}-amount`}
              label="Quantidade"
              value={amount}
              min={1}
              max={100}
              disabled={!canPlay}
              onSave={setAmount}
              className="w-28"
            />
            <Button
              variant="secondary"
              disabled={!canPlay || busy || !reason.trim()}
              onClick={() => adjustHumanity({ current: Math.max(-200, derived.humanity - amount) })}
            >
              Perder
            </Button>
            <Button
              variant="ghost"
              disabled={
                !canPlay || busy || !reason.trim() || derived.humanity >= derived.humanityMax
              }
              onClick={() =>
                adjustHumanity({
                  current: Math.min(derived.humanityMax, derived.humanity + amount),
                })
              }
            >
              Recuperar
            </Button>
            <p className="basis-full text-xs text-fg-muted">
              Perder: quando a cena pedir (trauma, ver algo horrível, drogas, implante novo fora da
              loja). Recuperar: correções do mestre; a terapia fica na aba Jogo. EMP atual{' '}
              {derived.stats.emp} de {sheet.stats.emp}.
            </p>
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
            <SavedNumber
              id={`${id}-current`}
              label="Atual (valor exato)"
              value={sheet.humanity.current}
              min={-200}
              max={derived.humanityMax}
              disabled={!canPlay || busy || !reason.trim()}
              onSave={(value) => adjustHumanity({ current: value })}
              className="w-36"
            />
            <SavedNumber
              id={`${id}-max`}
              label="Máxima"
              value={derived.humanityMax}
              min={0}
              max={derived.humanityMax + sheet.humanity.permanentLoss}
              disabled={!canPlay || busy || !reason.trim()}
              onSave={(value) => adjustHumanity({ max: value })}
              className="w-36"
            />
            <p className="basis-full text-xs text-fg-muted">
              A máxima vem da EMP e do cromo; aqui o mestre baixa (perda permanente) ou devolve o
              que já tinha tirado, até {derived.humanityMax + sheet.humanity.permanentLoss}.
            </p>
          </div>
          {sheet.humanity.log.length ? (
            <details className="mt-3">
              <summary className="cursor-pointer text-sm text-fg-secondary">
                Registro de ajustes ({sheet.humanity.log.length})
              </summary>
              <ul className="mt-2 flex flex-col gap-1 text-xs text-fg-muted">
                {sheet.humanity.log.map((entry, index) => (
                  <li key={`${entry.at}-${index}`}>
                    <span className="tabular">
                      {new Date(entry.at).toLocaleString('pt-BR', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </span>
                    {' · '}
                    {entry.text}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}
