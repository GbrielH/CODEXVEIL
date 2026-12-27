'use client';

import type { CampaignMember } from '@codexveil/database';
import { campaignRoleLabels } from '@codexveil/domain';
import { Crown } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  leaveCampaignAction,
  removeMemberAction,
  setMemberRoleAction,
  transferOwnershipAction,
} from '@/app/(app)/campanhas/actions';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import type { ActionResult } from '@/lib/actions';

interface MemberListProps {
  campaignId: string;
  campaignName: string;
  members: CampaignMember[];
  /** Personagens vinculados de cada participante (só o mestre recebe). */
  characterNames?: { userId: string; names: string[] }[];
  currentUserId: string;
  viewerIsOwner: boolean;
  viewerIsGm: boolean;
  isActive: boolean;
}

export function MemberList({
  campaignId,
  campaignName,
  members,
  characterNames = [],
  currentUserId,
  viewerIsOwner,
  viewerIsGm,
  isActive,
}: MemberListProps) {
  const router = useRouter();
  const { toast } = useToast();

  /** Executa a ação; erros mantêm o diálogo aberto com a mensagem. */
  const run = async (action: () => Promise<ActionResult | undefined>) => {
    const result = await action();
    if (result && !result.ok) throw new Error(result.message);
    if (result?.message) toast({ tone: 'success', title: result.message });
    router.refresh();
  };

  return (
    <ul className="divide-y divide-line">
      {members.map((member) => {
        const isSelf = member.userId === currentUserId;
        const canRemove =
          isActive &&
          !isSelf &&
          !member.isOwner &&
          (viewerIsOwner || (viewerIsGm && member.role === 'player'));
        const canChangeRole = isActive && viewerIsOwner && !member.isOwner;
        const canTransfer = isActive && viewerIsOwner && !member.isOwner && member.role === 'gm';
        const canLeave = isSelf && !member.isOwner;
        const promoting = member.role !== 'gm';
        const characters = characterNames.find((entry) => entry.userId === member.userId)?.names;

        return (
          <li
            key={member.userId}
            className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={member.displayName} icon={member.avatarIcon} />
              <div className="min-w-0">
                <p className="truncate font-medium text-fg">
                  {member.displayName}
                  {isSelf ? (
                    <span className="ml-1 text-sm font-normal text-fg-muted">(você)</span>
                  ) : null}
                </p>
                <div className="mt-0.5 flex flex-wrap gap-1.5">
                  <Badge
                    tone={member.role === 'gm' ? 'brand' : 'neutral'}
                    icon={
                      member.isOwner ? <Crown className="h-3 w-3" aria-hidden="true" /> : undefined
                    }
                  >
                    {member.isOwner ? 'Mestre responsável' : campaignRoleLabels[member.role]}
                  </Badge>
                </div>
                {member.isOwner ? (
                  <p className="mt-1 text-xs text-fg-muted">
                    Só ele arquiva, exclui a campanha e muda o papel dos participantes.
                  </p>
                ) : characters && member.role === 'player' ? (
                  <p className="mt-1 text-xs break-words text-fg-muted">
                    {characters.length
                      ? `Joga com ${characters.join(', ')}`
                      : 'Ainda sem personagem nesta campanha'}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 sm:justify-end">
              {canChangeRole ? (
                <ConfirmDialog
                  trigger={(open) => (
                    <Button size="sm" variant="ghost" className="min-h-11" onClick={open}>
                      {promoting ? 'Tornar mestre' : 'Tornar jogador'}
                    </Button>
                  )}
                  title={
                    promoting
                      ? `Tornar ${member.displayName} mestre?`
                      : `Tornar ${member.displayName} jogador?`
                  }
                  description={
                    promoting ? (
                      <div className="flex flex-col gap-2">
                        <p>
                          <strong className="text-fg">{member.displayName}</strong> passa a ver tudo
                          o que está escondido dos jogadores: roteiro, NPCs, segredos do mestre,
                          rolagens secretas e todas as fichas.
                        </p>
                        <p>
                          Também poderá editar a campanha, conduzir sessões, convidar e remover
                          jogadores. Arquivar, excluir e mudar papéis continuam só com você.
                        </p>
                        <p>Você pode desfazer depois, mas não o que a pessoa já tiver lido.</p>
                      </div>
                    ) : (
                      <>
                        <strong className="text-fg">{member.displayName}</strong> deixa de ver o que
                        está escondido dos jogadores e não edita mais a campanha. O que a pessoa
                        criou continua aqui.
                      </>
                    )
                  }
                  confirmLabel={promoting ? 'Tornar mestre' : 'Tornar jogador'}
                  tone="primary"
                  onConfirm={() =>
                    run(() =>
                      setMemberRoleAction(campaignId, member.userId, promoting ? 'gm' : 'player'),
                    )
                  }
                />
              ) : null}
              {canTransfer ? (
                <ConfirmDialog
                  trigger={(open) => (
                    <Button size="sm" variant="ghost" className="min-h-11" onClick={open}>
                      Transferir campanha
                    </Button>
                  )}
                  title="Transferir a campanha?"
                  description={
                    <>
                      <strong className="text-fg">{member.displayName}</strong> passará a ser o
                      mestre responsável por “{campaignName}”. Você continuará como mestre, mas não
                      poderá mais arquivar, excluir ou alterar papéis.
                    </>
                  }
                  confirmLabel="Transferir"
                  tone="primary"
                  onConfirm={() => run(() => transferOwnershipAction(campaignId, member.userId))}
                />
              ) : null}
              {canRemove ? (
                <ConfirmDialog
                  trigger={(open) => (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="min-h-11 text-danger"
                      aria-label={`Remover ${member.displayName} da campanha`}
                      onClick={open}
                    >
                      Remover
                    </Button>
                  )}
                  title={`Remover ${member.displayName}?`}
                  description="A pessoa perde o acesso à campanha na hora. Os personagens dela saem do grupo e dos combates abertos, mas continuam na conta dela. Para voltar, será preciso um novo convite."
                  confirmLabel="Remover participante"
                  onConfirm={() => run(() => removeMemberAction(campaignId, member.userId))}
                />
              ) : null}
              {canLeave ? (
                <ConfirmDialog
                  trigger={(open) => (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="min-h-11 text-danger"
                      onClick={open}
                    >
                      Sair da campanha
                    </Button>
                  )}
                  title="Sair da campanha?"
                  description="Você perderá o acesso ao conteúdo da campanha. Seus personagens continuam na sua conta. Para voltar, será preciso um novo convite."
                  confirmLabel="Sair"
                  onConfirm={() => run(() => leaveCampaignAction(campaignId))}
                />
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
