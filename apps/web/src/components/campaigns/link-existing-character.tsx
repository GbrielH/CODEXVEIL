'use client';

import { Link2, Unlink } from 'lucide-react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  linkExistingCharacterAction,
  unlinkOwnCharacterAction,
} from '@/app/(app)/campanhas/[campaignId]/link-actions';
import {
  CreationAnswersFields,
  answersComplete,
  answersFor,
} from '@/components/characters/creation-answers';
import { CpProgressPanel, useCpProgress } from '@/components/sheets/cyberpunk-red/ip-progress';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import type { LinkResult } from '@/lib/character-link';
import { characterPath } from '@/lib/routes';

export interface LinkableCharacter {
  id: string;
  name: string;
  /** Campanha em que a ficha já está (ela sai de lá ao vincular aqui); `null` = livre. */
  campaignName: string | null;
}

/**
 * "Adicionar personagem existente": as fichas do jogador do mesmo sistema. "Vincular" vincula de
 * verdade, aqui mesmo: pergunta antes (com as perguntas do mestre, se houver), confere as regras
 * da campanha no servidor e mostra o que falta se algo impedir.
 */
export function LinkExistingCharacter({
  campaignId,
  campaignName,
  characters,
  cyberpunk = false,
  questions = [],
}: {
  campaignId: string;
  campaignName: string;
  characters: LinkableCharacter[];
  cyberpunk?: boolean;
  /** Perguntas do mestre para entrar na campanha. */
  questions?: string[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [chosen, setChosen] = useState<LinkableCharacter | null>(null);
  const progressId = cyberpunk && chosen && !chosen.campaignName ? chosen.id : null;
  const progress = useCpProgress(progressId);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ message: string; issues: string[] } | null>(null);

  const close = () => {
    if (busy) return;
    setChosen(null);
    setProblem(null);
  };

  const link = async () => {
    if (!chosen || progress.blocked) return;
    setBusy(true);
    setProblem(null);
    const result: LinkResult = await linkExistingCharacterAction({
      campaignId,
      characterId: chosen.id,
      answers: answersFor(questions, answers),
    }).catch((): LinkResult => ({
      ok: false,
      code: 'validacao',
      message: 'Sem conexão com o servidor. Tente de novo.',
    }));
    setBusy(false);
    if (!result.ok) {
      if (progressId) progress.reload();
      setProblem({ message: result.message, issues: result.issues ?? [] });
      return;
    }
    toast({
      tone: 'success',
      title: `${result.characterName} entrou na campanha.`,
      description: 'Ele aparece no Grupo e na aba “Meu personagem”.',
    });
    setChosen(null);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-2 rounded-md border border-line p-3">
      <p className="text-sm font-medium text-fg">Adicionar personagem existente</p>
      {characters.length === 0 ? (
        <p className="text-sm text-fg-muted">
          Você não tem fichas deste sistema. Crie uma em “Criar personagem”.
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {characters.map((character) => (
            <li
              key={character.id}
              className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm text-fg">{character.name}</span>
                {character.campaignName ? (
                  <span className="block truncate text-xs text-fg-muted">
                    Hoje em “{character.campaignName}”: ao vincular aqui, sai de lá.
                  </span>
                ) : null}
              </span>
              <Button
                size="sm"
                variant="secondary"
                icon={<Link2 className="h-4 w-4" aria-hidden="true" />}
                onClick={() => {
                  setAnswers({});
                  setProblem(null);
                  setChosen(character);
                }}
              >
                Vincular
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Modal
        open={chosen !== null}
        onClose={close}
        busy={busy}
        title={chosen ? `Vincular ${chosen.name} a “${campaignName}”?` : ''}
        description="O personagem passa a aparecer no Grupo e na aba “Meu personagem”, e os mestres da campanha veem e podem editar a ficha. Ele continua seu: dá para desvincular depois."
      >
        {progressId ? <CpProgressPanel key={progressId} progress={progress} /> : null}
        {chosen?.campaignName ? (
          <Alert tone="warning">
            Ele está em “{chosen.campaignName}” e sai de lá (e de combates em andamento nela).
          </Alert>
        ) : null}
        {questions.length ? (
          <CreationAnswersFields questions={questions} values={answers} onChange={setAnswers} />
        ) : null}
        {problem ? (
          <Alert tone="danger" title={problem.message}>
            {problem.issues.length ? (
              <ul className="list-disc pl-5">
                {problem.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            ) : null}
            {chosen ? (
              <p className="mt-1">
                <a href={characterPath(chosen.id)} className="underline underline-offset-4">
                  Abrir a ficha para ajustar
                </a>
              </p>
            ) : null}
          </Alert>
        ) : null}
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="ghost" onClick={close} disabled={busy}>
            Cancelar
          </Button>
          <Button
            loading={busy}
            disabled={progress.blocked || !answersComplete(questions, answers)}
            icon={<Link2 className="h-4 w-4" aria-hidden="true" />}
            onClick={() => void link()}
          >
            Vincular
          </Button>
        </div>
      </Modal>
    </div>
  );
}

/** O personagem do jogador nesta campanha, com abrir a ficha e desvincular (com confirmação). */
export function OwnCampaignCharacter({
  campaignId,
  characterId,
  name,
}: {
  campaignId: string;
  characterId: string;
  name: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-parchment-300/40 bg-wine-900/20 px-3 py-2">
      <span className="min-w-0 flex-1 text-sm">
        <span className="block text-xs text-fg-muted">Seu personagem nesta campanha</span>
        <strong className="block truncate text-fg">{name}</strong>
      </span>
      <ButtonLink href={characterPath(characterId) as Route} size="sm" variant="ghost">
        Abrir ficha
      </ButtonLink>
      <ConfirmDialog
        trigger={(open) => (
          <Button
            size="sm"
            variant="ghost"
            onClick={open}
            icon={<Unlink className="h-4 w-4" aria-hidden="true" />}
          >
            Desvincular
          </Button>
        )}
        title={`Desvincular ${name} da campanha?`}
        description="O personagem continua seu, como ficha pessoal, mas deixa de aparecer para o grupo e para os mestres. Dá para vincular de novo depois."
        confirmLabel="Desvincular"
        onConfirm={async () => {
          const result = await unlinkOwnCharacterAction({ campaignId, characterId });
          if (!result.ok) throw new Error(result.message);
          toast({ tone: 'success', title: `${name} saiu da campanha.` });
          router.refresh();
        }}
      />
    </div>
  );
}
