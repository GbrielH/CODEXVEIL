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
import { useMemo, useState, type ComponentProps } from 'react';
import { useUnsavedWork } from '@/lib/campaign-nav';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { CheckRow, Chip, ChipRow } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/primitives';
import { Notice } from '@/components/ui/states';
import { fonts } from '@/lib/theme';
import { BodyMap } from './body-map';
import { CyberpunkCatalog } from './catalog';
import { ChromePromptCard } from './chrome-image';
import { ChromePiece } from './chrome-piece';
import { usePurchase } from './purchase';
import { NeonCard, Row, SavedNumberField, Stepper, eb, type CpMobileApi } from './ui';

/** A loja só com o que interessa: a região do corpo tocada ou o que cabe no espaço da peça. */
function ChromeCatalog({
  fits,
  region,
  ...props
}: Omit<ComponentProps<typeof CyberpunkCatalog>, 'filter'> & {
  /** Chaves que cabem na peça, separadas por `|`; `null` = loja da região. */
  fits: string | null;
  region: CpBodyRegion | 'all';
}) {
  // Função estável: a lista só é refeita quando a região ou a peça mudam.
  const filter = useMemo(() => {
    const keys = fits === null ? null : new Set(fits.split('|'));
    return (item: CpCatalogItem) =>
      item.kind === 'cp_cyberware' &&
      (keys
        ? keys.has(item.key)
        : region === 'all' ||
          chromeKeyRegion(item.key, item.group.replace(/^cyber-/, '')) === region);
  }, [fits, region]);
  return <CyberpunkCatalog {...props} filter={filter} />;
}

/**
 * Cromo no app: o mesmo corpo do site, com cada implante no lugar dele, os espaços de cada peça e a
 * loja de implantes. O jogador vê o que instalou, nunca quanto ainda aguenta; os números de
 * Humanidade são só da vista do mestre.
 */
export function CromoTab({ api, band = 0 }: { api: CpMobileApi; band?: number }) {
  const { sheet, derived, book, canPlay, busy, showHumanity } = api;
  const [amount, setAmount] = useState(1);
  const [reason, setReason] = useState('');
  useUnsavedWork(reason.trim() !== '');
  const [region, setRegion] = useState<CpBodyRegion | 'all'>('all');
  const [photo, setPhoto] = useState<{ piece: CpCyberware; mode: 'add' | 'remove' } | null>(null);
  /** Loja aberta: a região escolhida (ou tudo), ou um espaço de uma peça. */
  const [shop, setShop] = useState<{ host?: string } | null>(null);
  // NPC costuma não ter dinheiro: para o mestre, a loja já abre sem cobrar em vez de toda travada.
  const [free, setFree] = useState(showHumanity && sheet.money === 0);
  const purchase = usePurchase(api);
  const locked = !canPlay || busy;
  const issues = cyberwareIssues(sheet);
  const counts = chromeRegionCounts(sheet);
  const sides = chromeSides(sheet);
  const total = sheet.cyberware.length;
  const roots = chromeRoots(sheet);
  const regionInfo = region === 'all' ? null : CP_BODY_REGIONS.find((item) => item.id === region);
  const pieces =
    region === 'all' ? roots : roots.filter((piece) => chromeRegion(sheet, piece) === region);
  const host = shop?.host ? sheet.cyberware.find((piece) => piece.id === shop.host) : undefined;
  const hostSide = host ? pieceSideLabel(sheet, host) : '';
  const fits = host
    ? optionsForHost(book, sheet, host.id)
        .map((item) => item.key)
        .join('|')
    : null;
  // Todo ajuste do mestre passa pelo registro, com motivo obrigatório, igual ao site.
  const noReason = !reason.trim();
  const adjustHumanity = (change: { current?: number; max?: number }) =>
    void api.run(async () => {
      if (await api.update((current) => gmAdjustHumanity(current, { ...change, reason })))
        setReason('');
    });

  const store =
    shop && (host || !shop.host) ? (
      <NeonCard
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
            : `Compra descontando do dinheiro (${eb(sheet.money)}) e já instala; o efeito entra na ficha sozinho. ${showHumanity ? 'A perda de Humanidade é rolada em segredo: só você vê.' : 'O preço na mente você sente, não vê.'}`
        }
      >
        <Button compact variant="ghost" label="Fechar a loja" onPress={() => setShop(null)} />
        <AppText variant="small">Comum ou médica? {CP_MEDICAL_HELP}</AppText>
        {showHumanity ? (
          <CheckRow
            label="Instalar sem cobrar dinheiro (mestre: a história pediu). A Humanidade continua sendo cobrada."
            checked={free}
            onChange={setFree}
          />
        ) : null}
        <ChromeCatalog
          fits={fits}
          region={region}
          key={host?.id ?? region}
          book={book}
          addLabel="Instalar"
          disabled={locked}
          showHumanity={showHumanity}
          {...(free ? {} : { limit: sheet.money })}
          sheet={sheet}
          gm={showHumanity}
          {...(host ? { host: host.id } : {})}
          hideTerms
          onAdd={(line, item, check) => void purchase.buy(line, item, check, { free })}
        />
      </NeonCard>
    ) : null;

  return (
    <>
      {issues.length ? (
        <Notice
          tone="warning"
          title="Instalação incompleta"
          message={issues.map((issue) => `• ${issue}`).join('\n')}
        />
      ) : null}
      {photo ? (
        <ChromePromptCard piece={photo.piece} mode={photo.mode} onClose={() => setPhoto(null)} />
      ) : null}
      {purchase.extras}
      {/* Aberta por um espaço vazio, a loja entra no topo da aba: sem rolar para achar. */}
      {host ? store : null}
      <NeonCard
        title={`Seu cromo: ${total} ${total === 1 ? 'peça' : 'peças'}`}
        description={`${CP_CHROME_TERMS} Toque numa região do corpo, depois numa peça, depois nos slots dela: as opções aparecem dentro da peça em que estão.`}
      >
        <BodyMap counts={counts} sides={sides} selected={region} onSelect={setRegion} band={band} />
        <ChipRow>
          <Chip
            label={`Corpo todo (${total})`}
            selected={region === 'all'}
            onPress={() => setRegion('all')}
          />
        </ChipRow>
        {book.cyberware.length ? (
          <Button
            compact
            variant={shop && !host ? 'ghost' : 'primary'}
            label={
              shop && !host
                ? 'Fechar a loja'
                : regionInfo
                  ? `Comprar para: ${regionInfo.label}`
                  : 'Comprar implantes'
            }
            onPress={() => setShop(shop && !host ? null : {})}
          />
        ) : null}
        {regionInfo ? (
          <View style={{ gap: 2 }}>
            <AppText style={{ fontFamily: fonts.sansSemiBold }}>{regionInfo.label}</AppText>
            <AppText variant="small">{regionInfo.hint}</AppText>
          </View>
        ) : null}
        {host ? null : store}
        {!pieces.length ? (
          <AppText variant="muted">
            {total ? 'Nada instalado aqui.' : 'Nenhum implante ainda. Seu corpo ainda é todo seu.'}
          </AppText>
        ) : null}
        {pieces.map((piece) => (
          <ChromePiece
            key={piece.id}
            api={api}
            piece={piece}
            where={
              region === 'all'
                ? CP_BODY_REGIONS.find((item) => item.id === chromeRegion(sheet, piece))?.label
                : undefined
            }
            onPhoto={(shown, mode) => setPhoto({ piece: shown, mode })}
            onPickSlot={(slot) => {
              setShop({ host: slot.id });
              // Volta ao topo da aba, onde a loja do espaço acabou de abrir.
              api.goTo('cromo');
            }}
          />
        ))}
      </NeonCard>
      {!book.cyberware.length ? (
        <Notice
          title="Sem a loja de implantes"
          message="Os implantes à venda vêm do livro do Cyberpunk RED: a loja abre aqui quando ele estiver importado e liberado para esta ficha."
        />
      ) : null}
      {showHumanity ? (
        <NeonCard
          title={humanityGmLine(sheet)}
          description="Vista do mestre: o jogador nunca vê estes números, só a frase no topo da ficha."
        >
          <Stepper
            label="Quantidade"
            value={amount}
            min={1}
            max={100}
            disabled={!canPlay}
            onChange={setAmount}
          />
          <Row>
            <Button
              compact
              variant="secondary"
              label="Perder"
              disabled={locked || noReason}
              onPress={() => adjustHumanity({ current: Math.max(-200, derived.humanity - amount) })}
            />
            <Button
              compact
              variant="ghost"
              label="Recuperar"
              disabled={locked || noReason || derived.humanity >= derived.humanityMax}
              onPress={() =>
                adjustHumanity({
                  current: Math.min(derived.humanityMax, derived.humanity + amount),
                })
              }
            />
          </Row>
          <AppText variant="small">
            Perder: quando a cena pedir (trauma, ver algo horrível, drogas, implante novo fora da
            loja). Recuperar: correções do mestre; a terapia fica na aba Jogo. EMP atual{' '}
            {derived.stats.emp} de {sheet.stats.emp}.
          </AppText>
          <Field
            label="Motivo do ajuste (obrigatório, vai para o registro)"
            value={reason}
            maxLength={200}
            onChangeText={setReason}
            editable={canPlay}
          />
          <SavedNumberField
            label="Atual (valor exato)"
            value={sheet.humanity.current}
            min={-200}
            max={derived.humanityMax}
            disabled={locked || noReason}
            onSave={(value) => adjustHumanity({ current: value })}
          />
          <SavedNumberField
            label="Máxima"
            value={derived.humanityMax}
            max={derived.humanityMax + sheet.humanity.permanentLoss}
            disabled={locked || noReason}
            onSave={(value) => adjustHumanity({ max: value })}
          />
          <AppText variant="small">
            A máxima vem da EMP e do cromo; aqui o mestre baixa (perda permanente) ou devolve o que
            já tinha tirado, até {derived.humanityMax + sheet.humanity.permanentLoss}.
          </AppText>
          {sheet.humanity.log.length ? (
            <View style={{ gap: 2 }}>
              <AppText style={{ fontFamily: fonts.sansSemiBold }}>
                Registro de ajustes ({sheet.humanity.log.length})
              </AppText>
              {sheet.humanity.log.slice(0, 10).map((entry, index) => (
                <AppText key={`${entry.at}-${index}`} variant="small">
                  {new Date(entry.at).toLocaleString('pt-BR', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}{' '}
                  · {entry.text}
                </AppText>
              ))}
            </View>
          ) : null}
        </NeonCard>
      ) : null}
    </>
  );
}
