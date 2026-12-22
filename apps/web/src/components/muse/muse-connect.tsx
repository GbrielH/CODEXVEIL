'use client';

import type { ApiAuditEntry, ApiKeySummary, ApiScope } from '@codexveil/database';
import { KeyRound, ListChecks, PlugZap, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  addMuseKeyScopesAction,
  createMuseKeyAction,
  revokeMuseKeyAction,
} from '@/app/(app)/perfil/muse/actions';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { CopyButton } from '@/components/ui/copy-button';
import { CheckboxField, SelectField, TextField } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { formatDateTime } from '@/lib/format';

/** O que cada permissão deixa o Muse fazer — e o que continua fora do alcance dele. */
const SCOPES: { id: ApiScope; label: string; can: string; cannot: string }[] = [
  {
    id: 'ler',
    label: 'Ler (sempre ligado)',
    can: 'Ver as suas campanhas, sessões, biblioteca, mapas, personagens e anotações.',
    cannot: 'Não vê nada que você não veja na tela, e não muda nada.',
  },
  {
    id: 'campanhas',
    label: 'Criar e editar campanhas',
    can: 'Criar, editar e apagar campanhas que você mestra; criar e revogar convites; mexer nas suas anotações.',
    cannot: 'Não mexe em campanha alheia nem age como mestre onde você é jogador.',
  },
  {
    id: 'sessoes',
    label: 'Criar e editar sessões',
    can: 'Sessões, roteiro em blocos, quadros, revelações, liberar ou ocultar trechos e conduzir o combate.',
    cannot: 'Não libera trecho não marcado sem confirmar, como a tela.',
  },
  {
    id: 'biblioteca',
    label: 'Criar e editar a biblioteca',
    can: 'NPCs e monstros: criar, editar, apagar, liberar e ocultar para os jogadores.',
    cannot: 'O segredo do mestre continua só com mestres.',
  },
  {
    id: 'mapas',
    label: 'Criar e editar mapas',
    can: 'Mapas, grade, tokens, névoa de guerra e o mapa ativo da mesa.',
    cannot: 'Não mexe em mapa de campanha onde você é jogador além do que a tela deixa.',
  },
  {
    id: 'personagens',
    label: 'Criar e editar personagens',
    can: 'Criar ficha completa com as mesmas regras do assistente, editar e apagar os seus personagens.',
    cannot: 'Não cria personagem para outra pessoa.',
  },
  {
    id: 'imagens',
    label: 'Imagens (enviar)',
    can: 'Capas, retratos, NPCs, tokens, fundos de mapa e imagens de quadro e roteiro (PNG, JPEG ou WebP, até 2 MB).',
    cannot:
      'Sem ela marcada, o Muse cria tudo sem figura nenhuma. Só põe imagem onde você poderia pôr, e cada uso pede também a permissão daquele conteúdo.',
  },
];
const SCOPE_LABEL = Object.fromEntries(SCOPES.map((scope) => [scope.id, scope.label])) as Record<
  ApiScope,
  string
>;
const CREATE_ALL: ApiScope[] = [
  'ler',
  'campanhas',
  'sessoes',
  'biblioteca',
  'mapas',
  'personagens',
  'imagens',
];

const EXPIRY_OPTIONS = [
  { value: '90', label: '90 dias (recomendado)' },
  { value: '30', label: '30 dias' },
  { value: '365', label: '1 ano' },
  { value: 'never', label: 'Nunca (até você revogar)' },
] as const;

const STEPS = ['Permissões', 'Gerar a chave', 'Colar no Muse', 'Testar a conexão', 'Pronto'];

interface WhoAmI {
  dono: { id: string; nome: string };
  chave: { nome: string; permissoes: string[]; expira_em: string | null; primeiro_uso_em: string };
}

function keyStatus(key: ApiKeySummary): { label: string; tone: 'success' | 'danger' | 'neutral' } {
  if (key.revokedAt) return { label: 'Revogada', tone: 'danger' };
  if (key.expiresAt && new Date(key.expiresAt) <= new Date())
    return { label: 'Expirada', tone: 'neutral' };
  return { label: 'Ativa', tone: 'success' };
}

/** Permissões que faltam numa chave ativa, para somar sem trocar a chave. */
function AddScopes({
  keyId,
  current,
  onAdded,
}: {
  keyId: string;
  current: readonly ApiScope[];
  onAdded: (scopes: ApiScope[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [wanted, setWanted] = useState<ApiScope[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const missing = SCOPES.filter((scope) => !current.includes(scope.id));
  if (!missing.length) return null;
  const noImages = !current.includes('imagens');
  const show = () => {
    setWanted(noImages ? ['imagens'] : []);
    setError(null);
    setOpen(true);
  };
  const save = async () => {
    setBusy(true);
    setError(null);
    const result = await addMuseKeyScopesAction(keyId, wanted);
    setBusy(false);
    if (!result.ok) return setError(result.message);
    onAdded(result.scopes);
  };
  return (
    <div className="my-1 flex flex-col gap-2">
      {noImages ? (
        <p className="text-xs text-fg-secondary">
          Esta chave <strong>não envia imagens</strong>. Adicione a permissão aqui: a chave continua
          a mesma, sem reconectar o Muse.
        </p>
      ) : null}
      {open ? (
        <div className="flex flex-col gap-2 rounded-lg border border-line p-3">
          {missing.map((scope) => (
            <CheckboxField
              key={scope.id}
              id={`somar-${keyId}-${scope.id}`}
              label={scope.label}
              description={scope.can}
              checked={wanted.includes(scope.id)}
              onChange={(event) =>
                setWanted((all) =>
                  event.target.checked
                    ? [...all, scope.id]
                    : all.filter((entry) => entry !== scope.id),
                )
              }
            />
          ))}
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" loading={busy} disabled={!wanted.length} onClick={() => void save()}>
              Somar à chave
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <Button size="sm" variant="secondary" onClick={show}>
            Adicionar permissão
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Aviso no alto da tela: há uma chave ativa que não envia imagens. Um toque soma a permissão; a
 * chave é a mesma, então o Muse segue conectado, sem revogar nem colar nada de novo.
 */
function ImagesAlert({
  item,
  onAdded,
}: {
  item: ApiKeySummary;
  onAdded: (scopes: ApiScope[]) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const add = async () => {
    setBusy(true);
    setError(null);
    const result = await addMuseKeyScopesAction(item.id, ['imagens']);
    setBusy(false);
    if (!result.ok) return setError(result.message);
    onAdded(result.scopes);
  };
  return (
    <Alert tone="warning" title={`A chave “${item.name}” não envia imagens`}>
      <p>
        O Muse conectado com ela não consegue mandar capa, retrato, token nem fundo de mapa.
        Adicione a permissão aqui: a chave continua a mesma, sem revogar e sem reconectar, e vale na
        próxima chamada.
      </p>
      {error ? <p className="mt-2 text-danger">{error}</p> : null}
      <Button className="mt-3" size="sm" loading={busy} onClick={() => void add()}>
        Adicionar a permissão de imagens
      </Button>
    </Alert>
  );
}

export function MuseConnect({
  keys,
  audit,
  apiBase,
}: {
  keys: ApiKeySummary[];
  audit: ApiAuditEntry[];
  apiBase: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [step, setStep] = useState<number | null>(null);
  const [name, setName] = useState('Muse');
  const [scopes, setScopes] = useState<ApiScope[]>(CREATE_ALL);
  const [expiry, setExpiry] = useState<string>('90');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; key: string; prefix: string } | null>(null);
  const [test, setTest] = useState<
    { ok: true; who: WhoAmI } | { ok: false; message: string } | null
  >(null);

  // O que acabou de acontecer aqui aparece na lista na hora; o servidor confirma em seguida.
  const [added, setAdded] = useState<ApiKeySummary[]>([]);
  const [revokedNow, setRevokedNow] = useState<Record<string, string>>({});
  const [scopesNow, setScopesNow] = useState<Record<string, ApiScope[]>>({});
  const [usedNow, setUsedNow] = useState<Record<string, string>>({});
  const shownKeys = [
    ...added.filter((entry) => !keys.some((key) => key.id === entry.id)),
    ...keys,
  ].map((key) => ({
    ...key,
    scopes: scopesNow[key.id] ?? key.scopes,
    revokedAt: key.revokedAt ?? revokedNow[key.id] ?? null,
    firstUsedAt: key.firstUsedAt ?? usedNow[key.id] ?? null,
    lastUsedAt: key.lastUsedAt ?? usedNow[key.id] ?? null,
  }));
  const withoutImages = shownKeys.filter(
    (key) => keyStatus(key).label === 'Ativa' && !key.scopes.includes('imagens'),
  );
  const changeScopes = (id: string, next: ApiScope[]) => {
    setScopesNow((all) => ({ ...all, [id]: next }));
    toast({
      tone: 'success',
      title: 'Permissão adicionada.',
      description: 'A chave é a mesma: não precisa reconectar o Muse.',
    });
    router.refresh();
  };
  const markRevoked = (id: string) =>
    setRevokedNow((current) => ({ ...current, [id]: new Date().toISOString() }));

  const start = () => {
    setStep(0);
    setCreated(null);
    setTest(null);
    setError(null);
  };
  const toggle = (scope: ApiScope, on: boolean) =>
    setScopes((current) =>
      on ? [...new Set([...current, scope])] : current.filter((entry) => entry !== scope),
    );

  const generate = async () => {
    setBusy(true);
    setError(null);
    const result = await createMuseKeyAction({
      name,
      scopes,
      expiresInDays: expiry === 'never' ? null : Number(expiry),
    });
    setBusy(false);
    if (!result.ok) return setError(result.message);
    setCreated({ id: result.id, key: result.key, prefix: result.prefix });
    const now = new Date();
    setAdded((current) => [
      {
        id: result.id,
        name: name.trim(),
        prefix: result.prefix,
        scopes: [...new Set<ApiScope>(['ler', ...scopes])],
        createdAt: now.toISOString(),
        expiresAt:
          expiry === 'never'
            ? null
            : new Date(now.getTime() + Number(expiry) * 86_400_000).toISOString(),
        revokedAt: null,
        firstUsedAt: null,
        lastUsedAt: null,
        lastUsedIp: null,
        callsToday: 0,
      },
      ...current,
    ]);
    setStep(1);
    router.refresh();
  };

  const replace = async () => {
    if (!created) return;
    setBusy(true);
    const result = await revokeMuseKeyAction(created.id);
    setBusy(false);
    if (!result.ok) return setError(result.message);
    markRevoked(created.id);
    setCreated(null);
    setTest(null);
    setStep(0);
    router.refresh();
  };

  const runTest = async () => {
    if (!created) return;
    setBusy(true);
    setTest(null);
    try {
      // Mesmo site: o teste não depende do endereço público configurado.
      const response = await fetch('/api/v1/whoami', {
        headers: { authorization: `Bearer ${created.key}` },
        cache: 'no-store',
      });
      const body = (await response.json()) as WhoAmI & { erro?: { mensagem: string } };
      setTest(
        response.ok
          ? { ok: true, who: body }
          : { ok: false, message: body.erro?.mensagem ?? 'A chave não respondeu.' },
      );
      if (response.ok) {
        setUsedNow((current) => ({ ...current, [created.id]: new Date().toISOString() }));
        router.refresh();
      }
    } catch {
      setTest({ ok: false, message: 'Não foi possível falar com o Codexveil. Tente de novo.' });
    } finally {
      setBusy(false);
    }
  };

  const finish = () => {
    setStep(null);
    setCreated(null);
    setTest(null);
    router.refresh();
  };

  // A chave só é mostrada no passo em que nasce; o texto traz o lugar dela marcado.
  const museText = [
    'Integração Codexveil (API do Muse)',
    `Endereço base: ${apiBase}`,
    'Chave: COLE AQUI A CHAVE QUE VOCÊ COPIOU',
    'Envie em cada chamada o cabeçalho: Authorization: Bearer <chave>',
    `Teste de conexão: GET ${apiBase}/whoami`,
    'Erros vêm como { "erro": { "codigo", "mensagem", "campo" } }.',
    'Em criações, mande Idempotency-Key para poder repetir sem duplicar.',
  ].join('\n');

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
      <div className="flex flex-col gap-6">
        {withoutImages.map((key) => (
          <ImagesAlert key={key.id} item={key} onAdded={(next) => changeScopes(key.id, next)} />
        ))}
        <Card ornate>
          <CardHeader
            icon={<PlugZap className="h-5 w-5" aria-hidden="true" />}
            title="Nova conexão"
          />
          {step === null ? (
            <div className="flex flex-col gap-3 text-sm text-fg-secondary">
              <p>
                Uma <strong>chave</strong> é uma senha só para o Muse: com ela, ele age na sua conta
                como se fosse você clicando, mas só no que você permitir. Cada pessoa gera a própria
                chave; ela nunca dá acesso à conta de outra pessoa.
              </p>
              <p>São 5 passos curtos. A chave aparece uma vez só, então tenha o Muse aberto.</p>
              <div>
                <Button onClick={start} icon={<KeyRound className="h-4 w-4" aria-hidden="true" />}>
                  Gerar chave para o Muse
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              <ol className="flex flex-wrap gap-2 text-xs" aria-label="Passos">
                {STEPS.map((label, index) => (
                  <li key={label}>
                    <Badge tone={index === step ? 'brand' : index < step ? 'success' : 'neutral'}>
                      {index + 1}. {label}
                    </Badge>
                  </li>
                ))}
              </ol>

              {step === 0 ? (
                <div className="flex flex-col gap-4">
                  <TextField
                    id="muse-key-name"
                    label="Nome da conexão"
                    hint="Para você reconhecer depois (ex.: Muse do notebook)."
                    value={name}
                    maxLength={60}
                    onChange={(event) => setName(event.target.value)}
                  />
                  <fieldset className="flex flex-col gap-3">
                    <legend className="mb-1 text-sm font-medium">O que o Muse pode fazer</legend>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="secondary" onClick={() => setScopes(CREATE_ALL)}>
                        Criar conteúdo (tudo)
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setScopes(['ler'])}>
                        Só ler
                      </Button>
                    </div>
                    {SCOPES.map((scope) => (
                      <CheckboxField
                        key={scope.id}
                        id={`muse-scope-${scope.id}`}
                        label={scope.label}
                        checked={scope.id === 'ler' || scopes.includes(scope.id)}
                        disabled={scope.id === 'ler'}
                        onChange={(event) => toggle(scope.id, event.target.checked)}
                        description={
                          <>
                            {scope.can} <span className="text-fg-muted">{scope.cannot}</span>
                          </>
                        }
                      />
                    ))}
                  </fieldset>
                  {scopes.includes('imagens') ? null : (
                    <Alert tone="warning" title="Sem a permissão de imagens">
                      O Muse não vai conseguir enviar capa, retrato, token nem fundo de mapa. Marque{' '}
                      <strong>Imagens (enviar)</strong> se quiser isso. Dá para somar depois, na
                      lista de chaves, sem reconectar.
                    </Alert>
                  )}
                  <SelectField
                    id="muse-key-expiry"
                    label="Validade"
                    hint="Depois disso a chave para de funcionar sozinha. Você pode revogar antes."
                    value={expiry}
                    onChange={(event) => setExpiry(event.target.value)}
                  >
                    {EXPIRY_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </SelectField>
                  {error ? <Alert tone="danger">{error}</Alert> : null}
                  <div className="flex gap-2">
                    <Button onClick={generate} disabled={busy || !name.trim()}>
                      {busy ? 'Gerando…' : 'Gerar a chave'}
                    </Button>
                    <Button variant="ghost" onClick={() => setStep(null)}>
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : null}

              {step === 1 && created ? (
                <div className="flex flex-col gap-4">
                  <Alert tone="warning" title="Copie agora: ela não aparece de novo">
                    O Codexveil guarda só uma impressão da chave, não a chave. Se você fechar esta
                    tela sem copiar, revogue e gere outra. Não mande a chave para ninguém.
                  </Alert>
                  <code className="block break-all rounded-lg border border-border bg-card p-3 text-sm">
                    {created.key}
                  </code>
                  <div className="flex flex-wrap gap-2">
                    <CopyButton value={created.key} label="Copiar a chave" />
                    <Button variant="ghost" size="sm" onClick={replace} disabled={busy}>
                      Perdi a chave: revogar e gerar outra
                    </Button>
                  </div>
                  <div>
                    <Button onClick={() => setStep(2)}>Já copiei</Button>
                  </div>
                </div>
              ) : null}

              {step === 2 && created ? (
                <div className="flex flex-col gap-4 text-sm">
                  <p>
                    No Muse, abra as integrações (ou ferramentas) e cole o texto abaixo. Depois
                    troque <strong>COLE AQUI A CHAVE</strong> pela chave que você copiou no passo
                    anterior (ela começa com <code>{created.prefix}</code>). Por segurança, a chave
                    não aparece de novo aqui.
                  </p>
                  <pre className="whitespace-pre-wrap break-all rounded-lg border border-border bg-card p-3 text-xs">
                    {museText}
                  </pre>
                  <div className="flex flex-wrap gap-2">
                    <CopyButton value={museText} label="Copiar o texto para o Muse" />
                    <Button onClick={() => setStep(3)}>Já colei</Button>
                    <Button variant="ghost" size="sm" onClick={replace} disabled={busy}>
                      Perdi a chave: revogar e gerar outra
                    </Button>
                  </div>
                </div>
              ) : null}

              {step === 3 && created ? (
                <div className="flex flex-col gap-4 text-sm">
                  <p>
                    O teste faz a mesma chamada que o Muse faz primeiro (<code>GET /whoami</code>).
                    Se der certo, a chave conta o primeiro uso agora.
                  </p>
                  <div>
                    <Button onClick={runTest} disabled={busy}>
                      {busy ? 'Testando…' : 'Testar conexão'}
                    </Button>
                  </div>
                  {test?.ok ? (
                    <Alert tone="success" title="Conectado">
                      A chave “{test.who.chave.nome}” responde como {test.who.dono.nome || 'você'}.
                      Primeiro uso: {formatDateTime(test.who.chave.primeiro_uso_em)}. Permissões:{' '}
                      {test.who.chave.permissoes
                        .map((scope) => SCOPE_LABEL[scope as ApiScope] ?? scope)
                        .join(', ')}
                      .
                    </Alert>
                  ) : null}
                  {test && !test.ok ? <Alert tone="danger">{test.message}</Alert> : null}
                  {test?.ok ? (
                    <div>
                      <Button onClick={() => setStep(4)}>Continuar</Button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {step === 4 ? (
                <div className="flex flex-col gap-3 text-sm">
                  <p>
                    Pronto: o Muse já pode trabalhar na sua conta. Tudo o que ele criar, editar,
                    apagar ou liberar aparece em <strong>O que o Muse fez</strong>, nesta página.
                  </p>
                  <p>
                    Para cortar o acesso, use <strong>Revogar</strong> na lista de chaves: vale na
                    hora, a próxima chamada já é recusada.
                  </p>
                  <div>
                    <Button onClick={finish}>Concluir</Button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            icon={<ListChecks className="h-5 w-5" aria-hidden="true" />}
            title="O que o Muse fez"
          />
          {audit.length === 0 ? (
            <p className="text-sm text-fg-muted">
              Nada ainda. Cada criação, edição, exclusão ou liberação feita pela chave aparece aqui
              (só a ação e o alvo, nunca o conteúdo).
            </p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {audit.map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-2">
                  <span>
                    <strong>{entry.action}</strong>{' '}
                    <span className="text-fg-muted">
                      {entry.targetType} {entry.targetId ? entry.targetId.slice(0, 8) : ''}
                    </span>
                  </span>
                  <span className="text-xs text-fg-muted">
                    {entry.keyName} · {formatDateTime(entry.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
          title="Suas chaves"
        />
        {shownKeys.length === 0 ? (
          <p className="text-sm text-fg-muted">Nenhuma chave gerada.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {shownKeys.map((key) => {
              const status = keyStatus(key);
              return (
                <li
                  key={key.id}
                  className="flex flex-col gap-1 border-b border-border pb-3 text-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong>{key.name}</strong>
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </div>
                  <code className="text-xs text-fg-muted">{key.prefix}…</code>
                  <p className="text-xs text-fg-muted">
                    {key.scopes.map((scope) => SCOPE_LABEL[scope]).join(' · ')}
                  </p>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-xs">
                    <dt className="text-fg-muted">Criada</dt>
                    <dd>{formatDateTime(key.createdAt)}</dd>
                    <dt className="text-fg-muted">Primeiro uso</dt>
                    <dd>{key.firstUsedAt ? formatDateTime(key.firstUsedAt) : 'Ainda não usada'}</dd>
                    <dt className="text-fg-muted">Último uso</dt>
                    <dd>
                      {key.lastUsedAt
                        ? `${formatDateTime(key.lastUsedAt)}${key.lastUsedIp ? ` · IP ${key.lastUsedIp}` : ''}`
                        : 'Nunca'}
                    </dd>
                    <dt className="text-fg-muted">Chamadas hoje</dt>
                    <dd>{key.callsToday}</dd>
                    <dt className="text-fg-muted">Validade</dt>
                    <dd>{key.expiresAt ? formatDateTime(key.expiresAt) : 'Até revogar'}</dd>
                  </dl>
                  {status.label === 'Ativa' ? (
                    <AddScopes
                      key={key.scopes.join()}
                      keyId={key.id}
                      current={key.scopes}
                      onAdded={(next) => changeScopes(key.id, next)}
                    />
                  ) : null}
                  {status.label === 'Ativa' ? (
                    <ConfirmDialog
                      trigger={(open) => (
                        <div>
                          <Button size="sm" variant="danger" onClick={open}>
                            Revogar
                          </Button>
                        </div>
                      )}
                      title={`Revogar “${key.name}”?`}
                      description="A chave para de funcionar na hora: o Muse que a usa perde o acesso. Não dá para desfazer; se precisar, gere outra."
                      confirmLabel="Revogar a chave"
                      tone="danger"
                      onConfirm={async () => {
                        const result = await revokeMuseKeyAction(key.id);
                        if (!result.ok) throw new Error(result.message);
                        markRevoked(key.id);
                        router.refresh();
                      }}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={start}>
            Gerar outra chave
          </Button>
        </div>
      </Card>
    </div>
  );
}
