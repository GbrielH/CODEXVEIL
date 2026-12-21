'use client';

import {
  CP_BODY_REGIONS,
  CP_CHROME_TERMS,
  chromeCounts,
  chromeSides,
  chromeCoversHead,
  chromeLook,
  isSideMissing,
  pieceSideLabel,
  setCyberwareSide,
  withPieceSide,
  chromeRegion,
  chromeState,
  chromeSummary,
  cpCyberwareGroupHelp,
  cyberwareIssues,
  findCpSkill,
  fixCpItemText,
  gmAdjustHumanity,
  humanityGmLine,
  removeCyberware,
  removalNote,
  type CpBodyRegion,
  type CpCyberware,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Cpu, ImageIcon, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { TextField } from '@/components/ui/field';
import { useConfirm } from '@/components/ui/use-confirm';
import { SavedNumber, type CpSheetApi } from './api';
import { BodyMap, chromeImageSrc } from './body-map';
import { ChromePromptCard } from './chrome-prompt';

/**
 * Cromo: o corpo com cada implante no lugar dele. O jogador vê o que instalou, nunca quanto ainda
 * aguenta; a Humanidade em números (e os botões de perder e recuperar) é só da vista do mestre.
 */
export function CromoTab({ api }: { api: CpSheetApi }) {
  const id = useId();
  const { sheet, derived, canPlay, busy, showHumanity } = api;
  const [amount, setAmount] = useState(1);
  const [reason, setReason] = useState('');
  const [region, setRegion] = useState<CpBodyRegion | 'all'>('all');
  const [photo, setPhoto] = useState<{ piece: CpCyberware; mode: 'add' | 'remove' } | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const issues = cyberwareIssues(sheet);
  const counts = chromeCounts(sheet);
  const sides = chromeSides(sheet);
  const total = sheet.cyberware.length;
  const regionInfo = region === 'all' ? null : CP_BODY_REGIONS.find((item) => item.id === region);
  const pieces =
    region === 'all'
      ? sheet.cyberware
      : sheet.cyberware.filter((piece) => chromeRegion(sheet, piece) === region);
  // Todo ajuste do mestre passa pelo registro com motivo obrigatório, para a mesa saber o que mudou.
  const adjustHumanity = (change: { current?: number; max?: number }) =>
    void api.run(async () => {
      if (await api.update((current) => gmAdjustHumanity(current, { ...change, reason })))
        setReason('');
    });

  return (
    <div className="flex flex-col gap-6">
      {confirmDialog}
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
          description={`${CP_CHROME_TERMS} Toque numa região para ver o que está ali. Cada peça conta 1, as opções também; o que vem em par (um em cada olho, uma em cada perna) conta 2. Compre e instale na aba Equipamento.`}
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
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <BodyMap counts={counts} sides={sides} selected={region} onSelect={setRegion} />
          <section aria-live="polite" className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={region === 'all' ? 'primary' : 'ghost'}
                aria-pressed={region === 'all'}
                onClick={() => setRegion('all')}
              >
                Tudo ({total})
              </Button>
              {regionInfo ? (
                <h3 className="text-base">
                  {regionInfo.label} ({counts[regionInfo.id]})
                </h3>
              ) : null}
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
              {pieces.map((piece) => {
                const state = chromeState(sheet, piece);
                const where = CP_BODY_REGIONS.find(
                  (item) => item.id === chromeRegion(sheet, piece),
                );
                return (
                  <li key={piece.id}>
                    <details className="group rounded-md border border-line bg-sunken/60">
                      <summary className="flex cursor-pointer list-none items-center gap-3 p-2 [&::-webkit-details-marker]:hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element -- imagem estática */}
                        <img
                          src={chromeImageSrc(sheet, piece)}
                          alt=""
                          aria-hidden="true"
                          width={56}
                          height={56}
                          className="h-14 w-14 shrink-0 rounded-md bg-black object-cover mix-blend-screen"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-fg">
                              {piece.name}
                              {pieceSideLabel(sheet, piece)
                                ? ` (${pieceSideLabel(sheet, piece)})`
                                : ''}
                            </span>
                            {region === 'all' && where ? <Badge>{where.label}</Badge> : null}
                            {piece.active ? <Badge tone="success">Ligado</Badge> : null}
                          </span>
                          <span className="block truncate text-xs text-fg-secondary">
                            {chromeSummary(piece)}
                          </span>
                          {state ? (
                            <span className="block text-xs text-fg-muted">{state}</span>
                          ) : null}
                        </span>
                      </summary>
                      <div className="flex flex-col gap-2 border-t border-line p-3 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          {piece.skill ? (
                            <Badge tone="info">{findCpSkill(piece.skill)?.label}</Badge>
                          ) : null}
                          {chromeCoversHead(piece) ? (
                            <Badge>Protege o corpo e a cabeça</Badge>
                          ) : null}
                          {showHumanity && piece.humanityLost ? (
                            <Badge tone="danger">Humanidade −{piece.humanityLost}</Badge>
                          ) : null}
                          <span className="ml-auto flex items-center gap-1">
                            {chromeLook(piece) ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                icon={<ImageIcon className="h-4 w-4" aria-hidden="true" />}
                                onClick={() =>
                                  setPhoto({ piece: withPieceSide(sheet, piece), mode: 'add' })
                                }
                              >
                                Prompt para a foto
                              </Button>
                            ) : null}
                            {piece.key === 'sandevistan' ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={!canPlay || busy}
                                onClick={() =>
                                  void api.update((current) => ({
                                    ...current,
                                    cyberware: current.cyberware.map((item) =>
                                      item.id === piece.id
                                        ? { ...item, active: !item.active }
                                        : item,
                                    ),
                                  }))
                                }
                              >
                                {piece.active ? 'Desligar' : 'Ativar (+3 Iniciativa)'}
                              </Button>
                            ) : null}
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                              disabled={!canPlay || busy}
                              onClick={() =>
                                void confirm({
                                  title: `Remover ${piece.name}?`,
                                  description: `${removalNote(piece, api.book).text} O que estiver instalado nele sai junto. O que o cromo levou da sua mente não volta sozinho: só com terapia.`,
                                  confirmLabel: 'Remover',
                                  tone: 'danger',
                                }).then(async (ok) => {
                                  if (!ok) return;
                                  const done = await api.update((current) =>
                                    removeCyberware(current, piece.id),
                                  );
                                  if (done && chromeLook(piece))
                                    setPhoto({
                                      piece: withPieceSide(sheet, piece),
                                      mode: 'remove',
                                    });
                                })
                              }
                            >
                              Remover
                            </Button>
                          </span>
                        </div>
                        {isSideMissing(sheet, piece) ? (
                          <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                            <span>
                              De que lado do corpo está? A ficha ainda não sabe; anote para o mapa,
                              o prompt da foto e a loja acertarem.
                            </span>
                            {(['direito', 'esquerdo'] as const).map((side) => (
                              <Button
                                key={side}
                                size="sm"
                                variant="secondary"
                                disabled={!canPlay || busy}
                                onClick={() =>
                                  void api.update((current) =>
                                    setCyberwareSide(current, piece.id, side),
                                  )
                                }
                              >
                                Lado {side}
                              </Button>
                            ))}
                          </div>
                        ) : null}
                        <p className="whitespace-pre-wrap text-fg-secondary">
                          {(piece.text && fixCpItemText(piece.key, piece.text)) ||
                            cpCyberwareGroupHelp[piece.group]}
                        </p>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </Card>
      {showHumanity ? (
        <Card>
          <CardHeader
            title={`Sanidade (só o mestre vê): ${humanityGmLine(sheet)}`}
            description="Vista do mestre: o jogador nunca vê estes números, só a frase no topo da ficha. O painel com o grupo inteiro fica na aba Jogo da campanha, no botão Sanidade."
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
