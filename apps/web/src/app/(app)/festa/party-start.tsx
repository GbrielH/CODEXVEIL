'use client';

import { PARTY_CODE_LENGTH, PARTY_LIMITS, normalizePartyCode } from '@codexveil/domain';
import { createPartyRoom, joinPartyRoom } from '@codexveil/database';
import { DoorOpen, Plus } from 'lucide-react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { TextField } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { partyPath } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

export function PartyStart() {
  const router = useRouter();
  const { toast } = useToast();
  const [title, setTitle] = useState('');
  const [seconds, setSeconds] = useState<number>(PARTY_LIMITS.timerDefault);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);

  const go = async (kind: 'create' | 'join', action: () => Promise<string>) => {
    setBusy(kind);
    try {
      router.push(partyPath(await action()) as Route);
    } catch (cause) {
      toast({ tone: 'danger', title: failureMessage(cause, 'Não deu certo. Tente de novo.') });
      setBusy(null);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Card ornate>
        <CardHeader
          icon={<Plus className="h-5 w-5" aria-hidden="true" />}
          title="Criar sala"
          description="Você vira o mestre: conta a história e conduz as rodadas. Abra esta tela na TV ou no computador da mesa."
        />
        <div className="flex flex-col gap-3">
          <TextField
            id="party-title"
            label="Nome da partida (opcional)"
            maxLength={80}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <TextField
            id="party-timer"
            label="Tempo para escrever e para votar (segundos)"
            hint={`Vale para cada uma das duas fases, e dá para mudar durante a partida. De ${PARTY_LIMITS.timerMin} a ${PARTY_LIMITS.timerMax}; 0 é sem relógio.`}
            onBlur={() =>
              setSeconds((value) => (value > 0 ? Math.max(PARTY_LIMITS.timerMin, value) : 0))
            }
            type="number"
            min={0}
            max={PARTY_LIMITS.timerMax}
            value={seconds}
            onChange={(event) =>
              setSeconds(
                Math.min(
                  PARTY_LIMITS.timerMax,
                  Math.max(0, Math.trunc(Number(event.target.value) || 0)),
                ),
              )
            }
          />
          <Button
            loading={busy === 'create'}
            disabled={busy !== null}
            onClick={() =>
              void go('create', () =>
                createPartyRoom(getSupabaseBrowserClient(), title.trim(), seconds),
              )
            }
          >
            Criar sala
          </Button>
        </div>
      </Card>
      <Card>
        <CardHeader
          icon={<DoorOpen className="h-5 w-5" aria-hidden="true" />}
          title="Entrar com código"
          description="Para quem vai jogar. Entre por aqui, neste navegador, ou pelo app do Codexveil no celular: é a mesma partida."
        />
        <div className="flex flex-col gap-3">
          <TextField
            id="party-code"
            label="Código da sala"
            hint={`São ${PARTY_CODE_LENGTH} letras e números, grandes na tela do mestre.`}
            autoComplete="off"
            maxLength={PARTY_CODE_LENGTH + 2}
            value={code}
            onChange={(event) => setCode(normalizePartyCode(event.target.value))}
            className="font-mono tracking-[0.3em] uppercase"
          />
          <Button
            variant="secondary"
            loading={busy === 'join'}
            disabled={busy !== null || code.length !== PARTY_CODE_LENGTH}
            onClick={() => void go('join', () => joinPartyRoom(getSupabaseBrowserClient(), code))}
          >
            Entrar
          </Button>
        </div>
      </Card>
    </div>
  );
}
