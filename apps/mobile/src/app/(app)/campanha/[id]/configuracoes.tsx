import {
  getCampaign,
  campaignCoverPath,
  setCampaignCover,
  updateCampaign,
  updateCampaignTurnSettings,
  type CampaignDetail,
} from '@codexveil/database';
import {
  TURN_MODES,
  TURN_ORDER_MODES,
  turnModeLabels,
  turnOrderModeLabels,
  type TurnMode,
  type TurnOrderMode,
} from '@codexveil/domain';
import { campaignUpdateSchema, fieldErrorsFrom, type FieldErrors } from '@codexveil/validation';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { CampaignHeader } from '@/components/campaign/campaign-header';
import { Button } from '@/components/ui/button';
import { CheckRow } from '@/components/ui/controls';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { ImageUploadButtons } from '@/components/ui/image-upload';
import { PickerField } from '@/components/ui/picker';
import { AppText, Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { ErrorState, ForbiddenState, LoadingState, Notice } from '@/components/ui/states';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { useToast } from '@/components/ui/toast';
import { useUnsavedWork } from '@/lib/campaign-nav';
import { failureMessage } from '@/lib/errors';
import { useAsyncData } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase, siteUrl } from '@/lib/supabase';

/** O básico da campanha. O que muda ficha, livro ou dono fica no site, e a tela diz. */
export default function CampaignSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useCampaignTheme(id);
  const userId = useUserId();
  const toast = useToast();
  const { data, error, loading, refreshing, reload } = useAsyncData(async () => {
    const campaign = await getCampaign(getSupabase(), id, userId);
    return campaign?.role === 'gm' ? campaign : null;
  }, `${id}:${userId}`);

  if (loading) return <LoadingState />;
  if (error && !data)
    return (
      <Screen theme={theme}>
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  if (!data) return <ForbiddenState message="Só o mestre muda as configurações da campanha." />;
  return (
    <Screen theme={theme} width="wide" refreshing={refreshing} onRefresh={reload}>
      <CampaignHeader title="Configurações" campaign={data.name} theme={theme} />
      {data.status === 'active' ? (
        <>
          <SettingsForm
            key={JSON.stringify([data.name, data.description, data.settings, data.turnSettings])}
            campaign={data}
            onSaved={reload}
          />
          {/* Só o mestre troca a capa (o Storage confere); ela vai na hora, sem o botão de salvar. */}
          <Card>
            <AppText variant="heading">Capa da campanha</AppText>
            <AppText variant="muted">
              A imagem no topo da campanha e na lista de campanhas de todos os participantes. A
              troca vale na hora.
            </AppText>
            <ImageUploadButtons
              preset="scene"
              label="Enviar capa"
              currentPath={data.coverPath}
              pathFor={(fileName) => campaignCoverPath(data.id, fileName)}
              apply={(path) => setCampaignCover(getSupabase(), data.id, path)}
              onDone={() => {
                toast({ tone: 'success', title: 'Capa atualizada.' });
                reload();
              }}
            />
          </Card>
        </>
      ) : (
        <Notice
          tone="warning"
          title="Campanha arquivada"
          message="Nada pode ser alterado. Reative a campanha no site para mudar as configurações."
        />
      )}
      <Card>
        <AppText variant="heading">Só no site</AppText>
        <AppText variant="muted">
          Regras de criação de personagem, livros liberados, ações de combate próprias, papéis dos
          participantes, arquivar, transferir e excluir a campanha. Elas mudam a ficha ou o acesso
          de todo mundo e pedem uma tela maior para conferir antes.
        </AppText>
        <Button
          label="Abrir no site"
          variant="secondary"
          onPress={() => void Linking.openURL(`${siteUrl}/campanhas/${id}/configuracoes`)}
        />
      </Card>
    </Screen>
  );
}

function SettingsForm({ campaign, onSaved }: { campaign: CampaignDetail; onSaved: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const userId = useUserId();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [form, setForm] = useState({
    name: campaign.name,
    description: campaign.description,
    ...campaign.settings,
  });
  const [turns, setTurns] = useState(campaign.turnSettings);
  useUnsavedWork(
    form.name !== campaign.name ||
      form.description !== campaign.description ||
      form.partySheetsVisible !== campaign.settings.partySheetsVisible ||
      form.playersCanEditSheets !== campaign.settings.playersCanEditSheets ||
      JSON.stringify(turns) !== JSON.stringify(campaign.turnSettings),
  );

  const save = async () => {
    const parsed = campaignUpdateSchema.safeParse({
      name: form.name,
      description: form.description,
      partySheetsVisible: form.partySheetsVisible,
      playersCanEditSheets: form.playersCanEditSheets,
    });
    if (!parsed.success) {
      setErrors(fieldErrorsFrom(parsed.error));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const client = getSupabase();
      const now = await getCampaign(client, campaign.id, userId);
      const fields = (entry: CampaignDetail) =>
        JSON.stringify([entry.name, entry.description, entry.settings, entry.turnSettings]);
      if (now && fields(now) !== fields(campaign)) {
        const mine = await confirm({
          title: 'As configurações mudaram em outro lugar',
          message: 'Alguém salvou depois que você abriu esta tela. Gravar as suas por cima?',
          confirmLabel: 'Gravar as minhas',
          cancelLabel: 'Voltar',
          tone: 'danger',
        });
        if (!mine) return;
      }
      await updateCampaign(client, campaign.id, parsed.data);
      await updateCampaignTurnSettings(client, campaign.id, turns);
      toast({ tone: 'success', title: 'Configurações salvas.' });
      onSaved();
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'As configurações não foram salvas',
        description: failureMessage(cause),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 380, minWidth: 0 }}>
          <Card>
            <Field
              label="Nome da campanha"
              value={form.name}
              maxLength={80}
              error={errors.name}
              onChangeText={(name) => setForm((current) => ({ ...current, name }))}
            />
            <Field
              label="Descrição"
              hint="Todos os participantes leem."
              value={form.description}
              multiline
              maxLength={2000}
              error={errors.description}
              onChangeText={(description) => setForm((current) => ({ ...current, description }))}
            />
            <CheckRow
              label="Jogadores podem consultar as fichas uns dos outros"
              description="Só para ver. Você sempre vê todas."
              checked={form.partySheetsVisible}
              onChange={(partySheetsVisible) =>
                setForm((current) => ({ ...current, partySheetsVisible }))
              }
            />
            <CheckRow
              label="Jogadores podem editar a própria ficha"
              description="Desmarcado, só você muda atributos, perícias e dados básicos. Vida, recursos e inventário continuam com o jogador."
              checked={form.playersCanEditSheets}
              onChange={(playersCanEditSheets) =>
                setForm((current) => ({ ...current, playersCanEditSheets }))
              }
            />
          </Card>
        </View>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 380, minWidth: 0 }}>
          <Card>
            <AppText variant="heading">Turnos</AppText>
            <PickerField
              label="Como os turnos começam"
              value={turns.defaultMode}
              options={TURN_MODES.map((value) => ({ value, label: turnModeLabels[value] }))}
              onChange={(value) =>
                setTurns((current) => ({ ...current, defaultMode: value as TurnMode }))
              }
            />
            <PickerField
              label="Quem joga primeiro"
              value={turns.defaultOrder}
              options={TURN_ORDER_MODES.map((value) => ({
                value,
                label: turnOrderModeLabels[value],
              }))}
              onChange={(value) =>
                setTurns((current) => ({ ...current, defaultOrder: value as TurnOrderMode }))
              }
            />
            <CheckRow
              label="Jogadores veem a ordem dos turnos"
              description="Desmarcado, eles veem só de quem é a vez. Quem você ocultou nunca aparece."
              checked={turns.playersSeeOrder}
              onChange={(playersSeeOrder) =>
                setTurns((current) => ({ ...current, playersSeeOrder }))
              }
            />
          </Card>
        </View>
      </View>
      <Button label="Salvar configurações" loading={busy} onPress={() => void save()} />
    </>
  );
}
