import {
  createMapFromImage,
  gridForImage,
  listBoardsWithItems,
  setActiveMap,
  signedMediaUrls,
  updateMapToken,
  type MapToken,
  type SessionMap,
  type SessionMapPatch,
  type SessionSummary,
} from '@codexveil/database';
import { MAP_WEATHERS, mapWeatherLabels, sessionLabel, type MapWeather } from '@codexveil/domain';
import { Eye, EyeOff, ImagePlus } from 'lucide-react-native';
import { useState } from 'react';
import { Image, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { CheckRow, Chip, ChipRow } from '@/components/ui/controls';
import { useConfirm } from '@/components/ui/dialog';
import { PickerField, PickerSheet } from '@/components/ui/picker';
import { AppText, Badge, Card, CardTitle } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';
import {
  boardImages,
  isPartyToken,
  revealMessage,
  type BoardImage,
  type FogBrush,
} from './map-rules';

export interface FogTool {
  reveal: boolean;
  brush: FogBrush;
}

const BRUSHES: { value: FogBrush; label: string }[] = [
  { value: 1, label: '1 quadrado' },
  { value: 3, label: '3 × 3' },
  { value: 5, label: '5 × 5' },
  { value: 'area', label: 'Área' },
];

const weatherOptions = MAP_WEATHERS.map((value) => ({ value, label: mapWeatherLabels[value] }));

/** Proporção da imagem; sem conseguir ler o arquivo, vale o tamanho do cartão no Quadro. */
async function imageSize(image: BoardImage): Promise<{ width: number; height: number }> {
  const url = (await signedMediaUrls(getSupabase(), [image.path]))[image.path];
  if (!url) return image;
  return new Promise((resolve) =>
    Image.getSize(
      url,
      (width, height) => resolve({ width, height }),
      () => resolve(image),
    ),
  );
}

/** Escolher o mapa em preparo e mostrar ou esconder dos jogadores. */
export function GmMapChooser({
  campaignId,
  maps,
  map,
  tokens,
  party,
  sessions,
  session,
  canManage,
  onChoose,
  onChanged,
}: {
  campaignId: string;
  maps: SessionMap[];
  map: SessionMap | null;
  tokens: MapToken[];
  /** Ids dos personagens dos jogadores. */
  party: ReadonlySet<string>;
  sessions: SessionSummary[];
  session: SessionSummary | null;
  canManage: boolean;
  onChoose: (mapId: string) => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState<BoardImage[] | null>(null);
  const active = maps.find((entry) => entry.isActive) ?? null;

  const run = async (title: string, action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (cause) {
      toast({ tone: 'danger', title, description: failureMessage(cause) });
    } finally {
      setBusy(false);
      onChanged();
    }
  };

  const show = async () => {
    if (!map) return;
    const ok = await confirm({
      title: `Mostrar “${map.name}”?`,
      message: `${revealMessage(map, tokens, party)}${active ? `\nO mapa “${active.name}” sai da tela deles.` : ''}`,
      confirmLabel: 'Mostrar',
    });
    if (!ok) return;
    await run('O mapa não foi mostrado', async () => {
      const client = getSupabase();
      await setActiveMap(client, campaignId, map.id);
      // Os personagens dos jogadores preparados ocultos aparecem junto com o mapa.
      for (const token of tokens)
        if (token.isHidden && isPartyToken(token, party))
          await updateMapToken(client, token.id, { isHidden: false });
      toast({ tone: 'success', title: 'Os jogadores já estão vendo o mapa.' });
    });
  };

  const hide = () =>
    run('O mapa não foi escondido', async () => {
      await setActiveMap(getSupabase(), campaignId, null);
      toast({
        tone: 'success',
        title: 'Mapa escondido dos jogadores.',
        description: 'Pode levar até 20 segundos para sair da tela deles.',
      });
    });

  const openImages = () =>
    run('As imagens do Quadro não abriram', async () => {
      if (!session) return;
      const found = boardImages(await listBoardsWithItems(getSupabase(), session.id));
      if (found.length) setImages(found);
      else
        toast({
          tone: 'info',
          title: 'Nenhuma imagem nos quadros desta sessão',
          description: 'Ponha uma imagem no Quadro e ela aparece aqui para virar mapa.',
        });
    });

  const createFrom = (image: BoardImage) =>
    run('O mapa não foi criado', async () => {
      if (!session) return;
      const { width, height } = await imageSize(image);
      const name = `Mapa ${maps.length + 1}`;
      const mapId = await createMapFromImage(getSupabase(), {
        campaignId,
        sessionId: session.id,
        // Neutro: os jogadores leem este nome, e o título do quadro pode entregar a trama.
        name,
        path: image.path,
        ...gridForImage(width, height),
        activate: false,
      });
      onChoose(mapId);
      toast({
        tone: 'success',
        title: `“${name}” criado, só você vê.`,
        description: 'Confira e toque em “Mostrar aos jogadores” quando quiser.',
      });
    });

  return (
    <Card>
      <CardTitle
        title="Mapa do mestre"
        description={
          !map
            ? 'Nenhum mapa ainda. Use uma imagem do Quadro ou crie um no site, em Mapa.'
            : map.isActive
              ? 'Os jogadores estão vendo este mapa agora.'
              : active
                ? `Só você vê este. Os jogadores continuam em “${active.name}”.`
                : 'Só você vê este mapa. Os jogadores não têm nenhum na tela.'
        }
        action={
          map ? (
            <Badge
              label={map.isActive ? 'Na mesa' : 'Em preparo'}
              tone={map.isActive ? 'success' : 'parchment'}
            />
          ) : undefined
        }
      />
      {maps.length ? (
        <PickerField
          label="Mapa aberto (trocar aqui não muda a tela dos jogadores)"
          value={map?.id ?? ''}
          options={maps.map((entry) => {
            const from = sessions.find((item) => item.id === entry.sessionId);
            return {
              value: entry.id,
              label: `${entry.name}${entry.isActive ? ' (na mesa)' : ''}`,
              description: from ? sessionLabel(from) : undefined,
            };
          })}
          onChange={onChoose}
        />
      ) : null}
      {canManage && map ? (
        <Button
          label={map.isActive ? 'Esconder dos jogadores' : 'Mostrar aos jogadores'}
          variant={map.isActive ? 'secondary' : 'primary'}
          loading={busy}
          icon={
            map.isActive ? (
              <EyeOff size={18} color={colors.fg} />
            ) : (
              <Eye size={18} color={colors.primaryFg} />
            )
          }
          onPress={() => void (map.isActive ? hide() : show())}
        />
      ) : null}
      {canManage && session ? (
        <Button
          label="Usar uma imagem do Quadro"
          variant="secondary"
          disabled={busy}
          icon={<ImagePlus size={18} color={colors.fgAccent} />}
          onPress={() => void openImages()}
        />
      ) : null}
      <PickerSheet
        visible={images !== null}
        title="Imagem que vira mapa"
        hint="O mapa nasce com quadrados do tamanho da imagem e só você vê até mostrar."
        options={(images ?? []).map((image, index) => ({
          value: String(index),
          label: image.label,
        }))}
        onSelect={(value) => {
          const image = images?.[Number(value)];
          setImages(null);
          if (image) void createFrom(image);
        }}
        onClose={() => setImages(null)}
      />
    </Card>
  );
}

/** Névoa por toque e clima do mapa aberto. */
export function GmMapTools({
  map,
  tool,
  onTool,
  onEdit,
}: {
  map: SessionMap;
  tool: FogTool | null;
  onTool: (tool: FogTool | null) => void;
  onEdit: (patch: SessionMapPatch) => void;
}) {
  const confirm = useConfirm();
  const revealAll = async () => {
    const ok =
      !map.isActive ||
      (await confirm({
        title: 'Revelar o mapa inteiro?',
        message: 'Os jogadores veem tudo na hora, com os tokens que não estiverem ocultos.',
        confirmLabel: 'Revelar',
      }));
    if (ok) onEdit({ fogRevealed: [[0, 0, map.cols, map.rows]] });
  };
  return (
    <Card>
      <CardTitle
        title="Névoa e clima"
        description="A névoa cobre o que os jogadores ainda não descobriram. Para você ela é transparente; para eles, preta."
      />
      <CheckRow
        label="Névoa ligada"
        description={
          map.fogEnabled
            ? 'Os jogadores só veem o que você revelar.'
            : 'Os jogadores veem o mapa inteiro.'
        }
        checked={map.fogEnabled}
        onChange={(fogEnabled) => {
          if (!fogEnabled) onTool(null);
          onEdit({ fogEnabled });
        }}
      />
      {map.fogEnabled ? (
        <>
          <ChipRow>
            <Chip label="Mover tokens" selected={!tool} onPress={() => onTool(null)} />
            <Chip
              label="Revelar"
              selected={tool?.reveal === true}
              onPress={() => onTool({ reveal: true, brush: tool?.brush ?? 3 })}
            />
            <Chip
              label="Cobrir"
              selected={tool?.reveal === false}
              onPress={() => onTool({ reveal: false, brush: tool?.brush ?? 3 })}
            />
          </ChipRow>
          {tool ? (
            <>
              <AppText variant="small">Tamanho de cada toque:</AppText>
              <ChipRow>
                {BRUSHES.map(({ value, label }) => (
                  <Chip
                    key={label}
                    label={label}
                    selected={tool.brush === value}
                    onPress={() => onTool({ ...tool, brush: value })}
                  />
                ))}
              </ChipRow>
            </>
          ) : null}
          <View style={{ flexDirection: 'row', gap: spacing[2] }}>
            <Button
              label="Revelar tudo"
              variant="secondary"
              onPress={() => void revealAll()}
              style={{ flex: 1, paddingHorizontal: spacing[2] }}
            />
            <Button
              label="Cobrir tudo"
              variant="secondary"
              onPress={() => onEdit({ fogRevealed: [] })}
              style={{ flex: 1, paddingHorizontal: spacing[2] }}
            />
          </View>
        </>
      ) : null}
      <PickerField
        label="Clima (todos veem)"
        value={map.weather}
        options={weatherOptions}
        onChange={(value) => onEdit({ weather: value as MapWeather })}
      />
      <AppText variant="small">
        Só no site: pôr tokens novos, enviar imagem do aparelho, paredes, luzes, desenhos, áreas de
        magia e a névoa que abre sozinha.
      </AppText>
    </Card>
  );
}
