import { setSessionStatus } from '@codexveil/database';
import { sessionLabel } from '@codexveil/domain';
import { useRouter } from 'expo-router';
import { Play, ScrollText, Square } from 'lucide-react-native';
import { useContext, useState } from 'react';
import { View } from 'react-native';
import { CampaignBodySwap } from '@/components/cyberpunk-red/body-swap';
import { DicePanel } from '@/components/dice/dice';
import { RollFeed } from '@/components/dice/roll-feed';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { AppText, Badge, Card, CardTitle } from '@/components/ui/primitives';
import { Segmented } from '@/components/ui/segmented';
import { EmptyState, Notice } from '@/components/ui/states';
import { UnsavedTabContext, UnsavedWorkContext } from '@/lib/campaign-nav';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';
import { Combat } from './combat';
import { useGmTable } from './gm-table';
import { CpImprovement, CpQuickAward } from './cp-improvement';
import { Humanity } from './humanity';
import { Party } from './party';
import { Scene } from './scene';
import { SendMoney } from './send-money';

type Tab = 'combate' | 'grupo' | 'cena' | 'humanidade' | 'edinhos' | 'pm' | 'dados';

/** Mesa do mestre: as mesmas consultas e regras do Jogo do site, uma aba por vez no celular. */
export function GmGame() {
  const { campaign, session, systemId, canManage, stale, live, refresh, party } = useGmTable();
  const [tab, setTab] = useState<Tab>('combate');
  const work = useContext(UnsavedWorkContext);
  const confirm = useConfirm();

  const changeTab = async (next: Tab) => {
    if (next === tab) return;
    if (work && !(await work.canLeave(confirm, tab))) return;
    setTab(next);
  };

  return (
    <>
      <SessionCard />
      {systemId === 'cyberpunk-red' ? (
        <CampaignBodySwap
          campaignId={campaign.id}
          party={party}
          active={canManage}
          refresh={refresh}
        />
      ) : null}
      {stale || live === 'offline' ? (
        <Notice
          tone="warning"
          title="Sem conexão com a mesa"
          message="O que está na tela pode estar atrasado. O app tenta de novo sozinho."
          action={
            <Button
              label="Tentar agora"
              compact
              variant="secondary"
              onPress={() => void refresh()}
            />
          }
        />
      ) : null}
      <Segmented<Tab>
        value={tab}
        onChange={(next) => void changeTab(next)}
        wrap
        accessibilityLabel="Partes do jogo"
        options={[
          { value: 'combate', label: 'Combate' },
          { value: 'grupo', label: 'Grupo' },
          { value: 'cena', label: 'Cena' },
          ...(systemId === 'cyberpunk-red'
            ? [
                { value: 'humanidade' as const, label: 'Humanidade' },
                { value: 'edinhos' as const, label: 'Edinhos' },
                ...(canManage ? [{ value: 'pm' as const, label: 'Conceder PM' }] : []),
              ]
            : []),
          { value: 'dados', label: 'Dados' },
        ]}
      />
      {/* O combate continua montado: a iniciativa digitada não se perde ao olhar outra aba. */}
      <UnsavedTabContext.Provider value="combate">
        <View style={{ display: tab === 'combate' ? 'flex' : 'none' }}>
          {session ? <Combat /> : <NoSession />}
        </View>
      </UnsavedTabContext.Provider>
      <UnsavedTabContext.Provider value={tab}>
        {tab === 'grupo' ? (
          <>
            <Party />
            {systemId === 'cyberpunk-red' ? <CpImprovement key={campaign.id} /> : null}
          </>
        ) : null}
        {tab === 'pm' && systemId === 'cyberpunk-red' && canManage ? (
          <CpQuickAward key={campaign.id} />
        ) : null}
        {tab === 'cena' ? session ? <Scene /> : <NoSession /> : null}
        {tab === 'humanidade' ? <Humanity /> : null}
        {tab === 'edinhos' ? <SendMoney /> : null}
      </UnsavedTabContext.Provider>
      {tab === 'dados' ? (
        <>
          {canManage ? (
            <Card ornate>
              <CardTitle
                title="Rolar"
                description="Marque “Rolagem secreta” para só os mestres verem o resultado."
              />
              <DicePanel isGm systemId={systemId} />
            </Card>
          ) : null}
          <Card>
            <CardTitle title="Mural de rolagens" description="Tudo que a mesa rolou, ao vivo." />
            <RollFeed systemId={systemId} campaignId={campaign.id} canClear={canManage} />
          </Card>
        </>
      ) : null}
      <AppText variant="small">
        {systemId === 'assimilacao'
          ? 'Música, vídeo e imagens para a mesa ficam no Quadro. Só no site: conflitos e baralhos da Assimilação.'
          : 'Música, vídeo e imagens para a mesa ficam no Quadro.'}
      </AppText>
    </>
  );
}

function NoSession() {
  return (
    <EmptyState
      title="Nenhuma sessão marcada"
      description="Turnos e cena ficam guardados na sessão. Crie uma no site, em Sessão, e ela aparece aqui sozinha."
    />
  );
}

/** Sessão atual, com começar e concluir: os jogadores só rolam com a sessão em andamento. */
function SessionCard() {
  const { campaign, session, canManage, fail, reloadAll } = useGmTable();
  const router = useRouter();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const running = session?.status === 'in_progress';

  const change = async () => {
    if (!session) return;
    if (
      running &&
      !(await confirm({
        title: 'Concluir a sessão?',
        message: 'As rolagens dos jogadores travam até a próxima sessão começar.',
        confirmLabel: 'Concluir',
      }))
    )
      return;
    setBusy(true);
    try {
      await setSessionStatus(getSupabase(), session.id, running ? 'completed' : 'in_progress');
      reloadAll();
    } catch (error) {
      fail('A sessão não mudou', error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      {session ? (
        <CardTitle
          title={sessionLabel(session)}
          description={
            running
              ? 'Em andamento: os jogadores podem rolar.'
              : 'Ainda não começou: os jogadores não rolam na campanha até você iniciar.'
          }
          action={
            <Badge
              label={running ? 'Ao vivo' : 'Planejada'}
              tone={running ? 'success' : 'parchment'}
            />
          }
        />
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        {session && canManage ? (
          <Button
            label={running ? 'Concluir sessão' : 'Iniciar sessão'}
            variant={running ? 'secondary' : 'primary'}
            loading={busy}
            icon={
              running ? (
                <Square size={16} color={colors.fg} />
              ) : (
                <Play size={16} color={colors.primaryFg} />
              )
            }
            onPress={() => void change()}
          />
        ) : null}
        {session ? (
          <Button
            label="Roteiro"
            variant="secondary"
            icon={<ScrollText size={16} color={colors.fg} />}
            onPress={() => router.push(`/sessao/${session.id}?campanha=${campaign.id}`)}
          />
        ) : null}
      </View>
    </Card>
  );
}
