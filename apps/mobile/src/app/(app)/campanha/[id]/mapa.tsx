import {
  getActiveMap,
  getCampaign,
  getCampaignTurn,
  listCampaignCharacters,
  listCampaignMaps,
  listMapTokens,
  listSessions,
  moveMyToken,
  pickCurrentSession,
  signedMediaUrls,
  updateMapToken,
  tokenImagePaths,
  tokenSpeedSources,
  type MapToken,
  type SessionMap,
  type SessionSummary,
} from '@codexveil/database';
import {
  activeTurnTokenId,
  cellRect,
  formatMeters,
  gridDistance,
  movementCrossesWall,
  paintFog,
  tokenSizeSquares,
} from '@codexveil/domain';
import { tokenSpeedMeters } from '@codexveil/rpg-systems';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Eye, EyeOff, Maximize2, Swords, X, ZoomIn, ZoomOut } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, Modal, StatusBar, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDicePalette } from '@/components/dice/dice-color';
import { GmMapChooser, GmMapTools, type FogTool } from '@/components/map/gm-map-panel';
import { MapBoard } from '@/components/map/map-board';
import { brushRect } from '@/components/map/map-rules';
import { useMapEdits } from '@/components/map/use-map-edits';
import { Button, IconButton } from '@/components/ui/button';
import { AppText } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { useAsyncData, useRealtimeRefresh } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

type MapLayer = {
  path: string;
  x: number;
  y: number;
  width: number;
  rotation?: number;
  url: string;
  aspect: number;
};

/**
 * Mapa da sessão no app. O jogador recebe só o mapa que está na mesa e move o próprio token; o mestre
 * escolhe qualquer mapa da campanha, mostra ou esconde, abre a névoa, muda o clima e move todos.
 */
export default function CampaignMapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useCampaignTheme(id);
  const userId = useUserId();
  const toast = useToast();
  const palette = useDicePalette(id);
  const [zoom, setZoom] = useState(1);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [named, setNamed] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [tool, setTool] = useState<FogTool | null>(null);
  const [corner, setCorner] = useState<{ x: number; y: number } | null>(null);
  const router = useRouter();
  const edits = useMapEdits();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Tela cheia gira para a horizontal; ao sair, volta a seguir o aparelho.
  useEffect(() => {
    if (!fullscreen) return;
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(
      () => undefined,
    );
    return () => {
      void ScreenOrientation.unlockAsync().catch(() => undefined);
    };
  }, [fullscreen]);
  useEffect(() => {
    if (!named) return;
    const timer = setTimeout(() => setNamed(null), 4000);
    return () => clearTimeout(timer);
  }, [named]);
  const { data, error, loading, refreshing, reload, mutate } = useAsyncData(async () => {
    const client = getSupabase();
    const campaign = await getCampaign(client, id, userId);
    if (!campaign) return null;
    const readAt = edits.stamp();
    const gm = campaign.role === 'gm';
    const loadMaps = async (): Promise<{
      maps: SessionMap[];
      sessions: SessionSummary[];
      session: SessionSummary | null;
      map: SessionMap | null;
    }> => {
      if (!gm)
        return {
          maps: [],
          sessions: [],
          session: null,
          map: await getActiveMap(client, campaign.id),
        };
      const [maps, sessions] = await Promise.all([
        listCampaignMaps(client, campaign.id),
        listSessions(client, campaign.id),
      ]);
      const session = pickCurrentSession(sessions);
      // Abre no que os jogadores estão vendo; sem nenhum, no preparado para a sessão da vez.
      const map =
        maps.find((entry) => entry.id === chosenId) ??
        maps.find((entry) => entry.isActive) ??
        maps.find((entry) => entry.sessionId === session?.id) ??
        maps[0] ??
        null;
      return { maps, sessions, session, map };
    };
    const [{ maps, sessions, session, map }, party, turn] = await Promise.all([
      loadMaps(),
      listCampaignCharacters(client, campaign.id),
      getCampaignTurn(client, campaign.id).catch(() => null),
    ]);
    // Só em combate valem o limite de deslocamento e os metros; fora dele, movimentação livre.
    const inCombat = turn?.mode === 'combat' && turn.status === 'active';
    const own = party.find((character) => character.ownerId === userId) ?? null;
    const base = {
      campaign,
      readAt,
      maps,
      sessions,
      session,
      party: new Set(party.map((character) => character.id)),
      own,
      inCombat,
      turn,
    };
    const noSpeeds: Record<string, number> = {};
    if (!map)
      return {
        ...base,
        map: null,
        tokens: [] as MapToken[],
        imageUrl: null as string | null,
        tokenImages: {},
        layers: [] as MapLayer[],
        speeds: noSpeeds,
      };
    const tokens = await listMapTokens(client, map.id);
    // O deslocamento já vem com armadura, lesões e ferimento de agora.
    const speeds = await tokenSpeedSources(client, tokens, map.sessionId)
      .then((sources) => tokenSpeedMeters(tokens, sources))
      .catch(() => noSpeeds);
    const paths = await tokenImagePaths(client, tokens).catch((): Record<string, string> => ({}));
    const urls = await signedMediaUrls(client, [
      map.imagePath,
      ...map.images.map((layer) => layer.path),
      ...Object.values(paths),
    ]);
    // Imagens (camadas) com a proporção de cada uma, para desenhar na largura escolhida pelo mestre.
    const layers = await Promise.all(
      map.images.flatMap((layer) => {
        const url = urls[layer.path];
        if (!url) return [];
        return [
          new Promise<MapLayer>((resolve) =>
            Image.getSize(
              url,
              (width, height) => resolve({ ...layer, url, aspect: width ? height / width : 1 }),
              () => resolve({ ...layer, url, aspect: 1 }),
            ),
          ),
        ];
      }),
    );
    const tokenImages = Object.fromEntries(
      Object.entries(paths).flatMap(([tokenId, path]) =>
        urls[path] ? [[tokenId, urls[path]]] : [],
      ),
    );
    return {
      ...base,
      map,
      tokens,
      imageUrl: map.imagePath ? (urls[map.imagePath] ?? null) : null,
      tokenImages,
      layers,
      speeds,
    };
  }, `${id}:${userId}`);

  useRealtimeRefresh(
    `grade-app:${id}`,
    [
      { table: 'session_maps', filter: `campaign_id=eq.${id}` },
      { table: 'map_tokens', filter: `campaign_id=eq.${id}` },
      { table: 'campaign_turns', filter: `campaign_id=eq.${id}` },
      // Ferimento muda o deslocamento.
      { table: 'character_resources' },
    ],
    reload,
  );
  // Quando o mestre esconde o mapa o tempo real não avisa (RLS); confere de tempos em tempos.
  useEffect(() => {
    const timer = setInterval(reload, 20000);
    return () => clearInterval(timer);
  }, [reload]);

  if (loading) return <LoadingState />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) {
    return (
      <Screen theme={theme}>
        <EmptyState
          title="Campanha não encontrada"
          description="Ela não existe ou você não participa dela."
        />
      </Screen>
    );
  }

  const { tokens, imageUrl, tokenImages, layers, own, inCombat, turn, speeds } = data;
  const map = data.map ? edits.apply(data.map, data.readAt) : null;
  const myToken =
    tokens.find((token) => token.characterId !== null && token.characterId === own?.id) ?? null;
  const activeTokenId = activeTurnTokenId(tokens, turn);
  const myTurn =
    turn?.status === 'active' && turn.mode === 'combat' && turn.activeCharacterId === own?.id;

  // Mestre (no app também): move qualquer token, como no site; o jogador move só o próprio.
  const isGm = data.campaign.role === 'gm';
  const canManage = isGm && data.campaign.status === 'active';
  const movingToken = movingId ? (tokens.find((token) => token.id === movingId) ?? null) : null;

  const choose = (mapId: string) => {
    setChosenId(mapId);
    setMovingId(null);
    setCorner(null);
    reload();
  };
  const chooseTool = (next: FogTool | null) => {
    setTool(next);
    setCorner(null);
    setMovingId(null);
  };
  const setTokenHidden = async (token: MapToken, isHidden: boolean) => {
    try {
      await updateMapToken(getSupabase(), token.id, { isHidden });
    } catch (cause) {
      toast({ tone: 'danger', title: 'O token não mudou', description: failureMessage(cause) });
    }
    reload();
  };

  const tap = (x: number, y: number, touched: MapToken | null, visible: MapToken[]) => {
    if (!map || (isGm && !canManage)) return;
    if (tool && isGm) {
      if (tool.brush === 'area' && !corner) {
        setCorner({ x, y });
        return;
      }
      const area =
        tool.brush === 'area'
          ? cellRect(corner ?? { x, y }, { x, y }, map.cols, map.rows)
          : brushRect({ x, y }, tool.brush, map.cols, map.rows);
      setCorner(null);
      edits.edit(
        map,
        data.readAt,
        { fogRevealed: paintFog(map.fogRevealed, area, tool.reveal) },
        reload,
      );
      return;
    }
    if (!movingToken) {
      if (touched && (isGm || touched.id === myToken?.id)) setMovingId(touched.id);
      else if (touched) setNamed(touched.id);
      return;
    }
    // Tocar de novo no token escolhido cancela; em outro (mestre), troca a escolha.
    if (touched?.id === movingToken.id) {
      setMovingId(null);
      return;
    }
    if (touched && isGm) {
      setMovingId(touched.id);
      return;
    }
    const side = tokenSizeSquares[movingToken.size];
    const nx = Math.max(0, Math.min(map.cols - side, x));
    const ny = Math.max(0, Math.min(map.rows - side, y));
    setMovingId(null);
    // Outro token no destino impede; paredes só barram os jogadores. O que está sob a névoa ou no
    // escuro não impede: o aviso contaria ao jogador que há alguém ali.
    const occupied = visible.some((other) => {
      if (other.id === movingToken.id) return false;
      const otherSide = tokenSizeSquares[other.size];
      return (
        nx < other.x + otherSide &&
        other.x < nx + side &&
        ny < other.y + otherSide &&
        other.y < ny + side
      );
    });
    const walled =
      !isGm &&
      movementCrossesWall(
        map.walls,
        { x: movingToken.x + side / 2, y: movingToken.y + side / 2 },
        { x: nx + side / 2, y: ny + side / 2 },
      );
    if (occupied || walled) {
      toast({
        tone: 'warning',
        title: occupied ? 'Quadrado ocupado' : 'Parede no caminho',
        description: occupied
          ? 'Já há outro token ali.'
          : 'Contorne a parede, em mais de um movimento.',
      });
      return;
    }
    const mineMoving = movingToken.id === myToken?.id;
    if (inCombat && mineMoving) {
      const walked = gridDistance(movingToken, { x: nx, y: ny }, data.campaign.systemId);
      const limit = speeds[movingToken.id] ?? null;
      const over = limit !== null && walked.meters > limit;
      toast({
        tone: over ? 'danger' : 'info',
        title: `Você andou ${formatMeters(walked.meters)}${limit !== null ? ` de ${formatMeters(limit)}` : ''}`,
        description: over
          ? 'Passou do seu deslocamento de agora, que já conta armadura, lesões e ferimento (o movimento foi feito; combine com o mestre).'
          : map.showGrid
            ? `${walked.squares} ${walked.squares === 1 ? 'quadrado' : 'quadrados'} de 1,5 m.`
            : 'Dentro do seu deslocamento.',
      });
    }
    mutate((current) =>
      current
        ? {
            ...current,
            tokens: current.tokens.map((token) =>
              token.id === movingToken.id ? { ...token, x: nx, y: ny } : token,
            ),
          }
        : current,
    );
    const client = getSupabase();
    (isGm && !mineMoving
      ? updateMapToken(client, movingToken.id, { x: nx, y: ny })
      : moveMyToken(client, movingToken.id, nx, ny)
    ).catch((cause: unknown) => {
      toast({
        tone: 'danger',
        title: 'O token não foi movido',
        description: failureMessage(cause),
      });
      reload();
    });
  };

  const board = (maxHeight: number) =>
    map ? (
      <MapBoard
        map={map}
        tokens={tokens}
        imageUrl={imageUrl}
        tokenImages={tokenImages}
        layers={layers}
        systemId={data.campaign.systemId}
        myCharacterId={own?.id ?? null}
        zoom={zoom}
        selected={movingToken !== null && movingToken.id === myToken?.id}
        movingTokenId={movingId}
        namedTokenId={named}
        activeTokenId={activeTokenId}
        freeMovement={!inCombat}
        speeds={speeds}
        colorOfCharacter={(characterId) => palette.colorOfCharacter(characterId)}
        onTapCell={tap}
        maxHeight={maxHeight}
        isGm={isGm}
        corner={corner}
      />
    ) : null;

  return (
    <Screen
      theme={theme}
      eyebrow={data.campaign.name}
      title={map?.name ?? 'Mapa'}
      refreshing={refreshing}
      onRefresh={reload}
    >
      <Stack.Screen options={{ title: 'Mapa' }} />
      {isGm ? (
        <>
          <Button
            label="Jogo do mestre"
            variant="secondary"
            icon={<Swords size={16} color={colors.fgAccent} />}
            onPress={() => router.push({ pathname: '/campanha/[id]/jogo', params: { id } })}
          />
          <GmMapChooser
            campaignId={id}
            maps={data.maps}
            map={map}
            tokens={tokens}
            party={data.party}
            sessions={data.sessions}
            session={data.session}
            canManage={canManage}
            onChoose={choose}
            onChanged={reload}
          />
        </>
      ) : null}
      {!map ? (
        isGm ? null : (
          <EmptyState
            title="Nenhum mapa ativo"
            description="Quando o mestre mostrar um mapa da sessão, ele aparece aqui na hora."
          />
        )
      ) : (
        <>
          {inCombat ? (
            <View
              style={{
                borderWidth: 1,
                borderColor: myTurn ? '#f6c453' : colors.line,
                borderRadius: 8,
                padding: 10,
                backgroundColor: myTurn ? 'rgba(246,196,83,0.12)' : colors.sunken,
              }}
            >
              <AppText variant="small">
                {turn?.activeName ? `Vez de ${turn.activeName}` : 'Vez do mestre'} · rodada{' '}
                {turn?.round ?? 0}
              </AppText>
              {myTurn ? <AppText variant="heading">Sua vez</AppText> : null}
            </View>
          ) : null}
          <AppText variant="small">
            {tool && isGm
              ? tool.brush === 'area'
                ? corner
                  ? 'Agora toque no canto oposto da área.'
                  : `Toque em um canto da área que quer ${tool.reveal ? 'revelar' : 'cobrir'}.`
                : `Toque no mapa para ${tool.reveal ? 'revelar' : 'cobrir'}. Para voltar a mover, escolha “Mover tokens”.`
              : movingToken
                ? `Agora toque ${map.showGrid ? 'no quadrado' : 'no lugar'} para onde ${movingToken.id === myToken?.id ? 'quer ir' : `levar ${movingToken.label || 'o token'}`}.`
                : isGm
                  ? `Mestre: toque em qualquer token e depois ${map.showGrid ? 'no quadrado de destino. Cada quadrado = 1,5 m.' : 'no lugar de destino.'}`
                  : myToken
                    ? `Toque no seu token (borda branca) e depois ${map.showGrid ? 'no quadrado' : 'no lugar'} de destino. Toque em outro token para ver o nome.${map.showGrid ? ' Cada quadrado = 1,5 m.' : ''}`
                    : 'O mestre ainda não colocou o seu personagem no mapa.'}
          </AppText>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }}>
            <IconButton
              icon={<Maximize2 size={18} color={colors.fg} />}
              accessibilityLabel="Mapa em tela cheia"
              onPress={() => setFullscreen(true)}
            />
            <IconButton
              icon={<ZoomOut size={18} color={colors.fg} />}
              accessibilityLabel="Diminuir o zoom"
              onPress={() => setZoom((value) => Math.max(0.5, value - 0.25))}
            />
            <IconButton
              icon={<ZoomIn size={18} color={colors.fg} />}
              accessibilityLabel="Aumentar o zoom"
              onPress={() => setZoom((value) => Math.min(3, value + 0.25))}
            />
          </View>
          {movingToken && canManage ? (
            <Button
              label={
                movingToken.isHidden
                  ? `Mostrar ${movingToken.label || 'token'} aos jogadores`
                  : `Ocultar ${movingToken.label || 'token'} dos jogadores`
              }
              variant="secondary"
              icon={
                movingToken.isHidden ? (
                  <Eye size={16} color={colors.fgAccent} />
                ) : (
                  <EyeOff size={16} color={colors.fgSecondary} />
                )
              }
              onPress={() => void setTokenHidden(movingToken, !movingToken.isHidden)}
            />
          ) : null}
          {/* Um tabuleiro de cada vez: dois desenhariam tudo (e o clima) em dobro. */}
          {fullscreen ? null : board(520)}
          <Modal
            visible={fullscreen}
            animationType="fade"
            supportedOrientations={['landscape', 'portrait']}
            onRequestClose={() => setFullscreen(false)}
          >
            <StatusBar hidden />
            <View
              style={{
                flex: 1,
                backgroundColor: '#0b0b0f',
                paddingLeft: insets.left,
                paddingRight: insets.right,
              }}
            >
              {fullscreen ? board(window.height) : null}
              <View
                style={{
                  position: 'absolute',
                  top: 12,
                  right: 12 + insets.right,
                  flexDirection: 'row',
                  gap: 6,
                }}
              >
                <IconButton
                  icon={<ZoomOut size={18} color={colors.fg} />}
                  accessibilityLabel="Diminuir o zoom"
                  onPress={() => setZoom((value) => Math.max(0.5, value - 0.25))}
                />
                <IconButton
                  icon={<ZoomIn size={18} color={colors.fg} />}
                  accessibilityLabel="Aumentar o zoom"
                  onPress={() => setZoom((value) => Math.min(3, value + 0.25))}
                />
                <IconButton
                  icon={<X size={18} color={colors.fg} />}
                  accessibilityLabel="Sair da tela cheia"
                  onPress={() => setFullscreen(false)}
                />
              </View>
            </View>
          </Modal>
          {canManage ? (
            <GmMapTools
              map={map}
              tool={tool}
              onTool={chooseTool}
              onEdit={(patch) => edits.edit(map, data.readAt, patch, reload)}
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}
