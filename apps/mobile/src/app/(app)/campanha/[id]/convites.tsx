import {
  createCampaignInvite,
  getCampaign,
  listCampaignInvites,
  revokeCampaignInvite,
  type CampaignInvite,
} from '@codexveil/database';
import { INVITE_MAX_TTL_DAYS, formatInviteCode, inviteStatusLabels } from '@codexveil/domain';
import { inviteCreateSchema } from '@codexveil/validation';
import { useLocalSearchParams } from 'expo-router';
import { Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { useUnsavedDraft, useUnsavedWork } from '@/lib/campaign-nav';
import { Share, View } from 'react-native';
import { CampaignHeader } from '@/components/campaign/campaign-header';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { PickerField } from '@/components/ui/picker';
import { AppText, Badge, Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { ErrorState, ForbiddenState, LoadingState } from '@/components/ui/states';
import { useCampaignTheme } from '@/components/ui/system-theme';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { useAsyncData } from '@/lib/hooks';
import { useUserId } from '@/lib/session';
import { getSupabase, siteUrl } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

const DAYS = [1, 3, 7, 14, INVITE_MAX_TTL_DAYS];
const USES = [1, 2, 4, 6, 10];
const date = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
});

/** Convites da campanha: o mestre cria, manda e cancela. O código só chega à conta dele. */
export default function InvitesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useCampaignTheme(id);
  const userId = useUserId();
  const toast = useToast();
  const confirm = useConfirm();
  const [days, setDays] = useState('7');
  const [uses, setUses] = useState('1');
  const [email, setEmail] = useState('');
  const markSaved = useUnsavedDraft({ days, uses });
  useUnsavedWork(email.trim() !== '');
  const [problem, setProblem] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const { data, error, loading, refreshing, reload } = useAsyncData(async () => {
    const client = getSupabase();
    const campaign = await getCampaign(client, id, userId);
    if (campaign?.role !== 'gm') return null;
    return { campaign, invites: await listCampaignInvites(client, id) };
  }, `${id}:${userId}`);

  if (loading) return <LoadingState />;
  if (error && !data)
    return (
      <Screen theme={theme}>
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  if (!data) return <ForbiddenState message="Só o mestre da campanha vê os convites." />;
  const { campaign, invites } = data;

  const send = (code: string) =>
    Share.share({
      message: `Você foi convidado para a campanha ${campaign.name} no Codexveil. Código: ${formatInviteCode(code)}\n${siteUrl}/convite/${code}`,
    }).catch(() => undefined);

  const create = async () => {
    const parsed = inviteCreateSchema.safeParse({
      expiresInDays: Number(days),
      maxUses: uses === 'livre' ? null : Number(uses),
      invitedEmail: email.trim() || null,
    });
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message);
      return;
    }
    setProblem(undefined);
    setBusy(true);
    try {
      const { code } = await createCampaignInvite(getSupabase(), id, parsed.data);
      markSaved();
      setEmail((current) => (current === email ? '' : current));
      reload();
      await send(code);
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'O convite não foi criado',
        description: failureMessage(cause),
      });
    } finally {
      setBusy(false);
    }
  };
  const revoke = async (invite: CampaignInvite) => {
    const sure = await confirm({
      title: 'Cancelar este convite?',
      message: 'O código para de funcionar na hora. Quem já entrou continua na campanha.',
      confirmLabel: 'Cancelar convite',
      cancelLabel: 'Voltar',
      tone: 'danger',
    });
    if (!sure) return;
    try {
      await revokeCampaignInvite(getSupabase(), invite.id);
      toast({ tone: 'info', title: 'Convite cancelado.' });
    } catch (cause) {
      toast({
        tone: 'danger',
        title: 'O convite não foi cancelado',
        description: failureMessage(cause),
      });
    }
    reload();
  };

  return (
    <Screen theme={theme} refreshing={refreshing} onRefresh={reload}>
      <CampaignHeader title="Convites" campaign={campaign.name} theme={theme} />
      {campaign.status === 'active' ? (
        <Card>
          <AppText variant="heading">Chamar alguém</AppText>
          <AppText variant="small">
            O convite é um código. Quem recebe abre o link ou digita o código em Convite, no app ou
            no site.
          </AppText>
          <PickerField
            label="Vale por"
            value={days}
            options={DAYS.map((value) => ({
              value: String(value),
              label: value === 1 ? '1 dia' : `${value} dias`,
            }))}
            onChange={setDays}
          />
          <PickerField
            label="Quantas pessoas podem usar"
            value={uses}
            options={[
              ...USES.map((value) => ({
                value: String(value),
                label: value === 1 ? '1 pessoa' : `${value} pessoas`,
              })),
              { value: 'livre', label: 'Sem limite até vencer' },
            ]}
            onChange={setUses}
          />
          <Field
            label="E-mail da pessoa"
            hint="Opcional. Preenchido, só a conta com esse e-mail consegue entrar."
            value={email}
            error={problem}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={setEmail}
          />
          <Button label="Criar e enviar" loading={busy} onPress={() => void create()} />
        </Card>
      ) : null}
      {invites.length === 0 ? <AppText variant="muted">Nenhum convite criado.</AppText> : null}
      {invites.map((invite) => (
        <Card key={invite.id}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
            <AppText selectable variant="heading" style={{ flex: 1 }}>
              {formatInviteCode(invite.code)}
            </AppText>
            <Badge
              label={inviteStatusLabels[invite.status]}
              tone={invite.status === 'active' ? 'success' : 'neutral'}
            />
          </View>
          <AppText variant="small">
            {invite.invitedFriendName
              ? `Para ${invite.invitedFriendName} · `
              : invite.invitedEmail
                ? `Para ${invite.invitedEmail} · `
                : ''}
            {invite.maxUses === null
              ? `usado ${invite.usesCount} ${invite.usesCount === 1 ? 'vez' : 'vezes'}`
              : `usado ${invite.usesCount} de ${invite.maxUses}`}
            {' · '}vence em {date.format(new Date(invite.expiresAt))}
          </AppText>
          {invite.status === 'active' ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
              <Button
                label="Enviar"
                variant="secondary"
                icon={<Share2 size={16} color={colors.fg} />}
                onPress={() => void send(invite.code)}
              />
              <Button label="Cancelar" variant="ghost" onPress={() => void revoke(invite)} />
            </View>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}
