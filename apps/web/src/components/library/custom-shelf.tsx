'use client';

import {
  CAMPAIGN_MEDIA_BUCKET,
  addLibraryEntry,
  campaignMapPath,
  createLibraryFolder,
  deleteLibraryFolder,
  libraryEntryId,
  removeLibraryEntry,
  updateLibraryEntry,
  updateLibraryFolder,
  type LibraryEntry,
  type LibraryEntryInput,
  type LibraryFolder,
  type LibraryShares,
} from '@codexveil/database';
import { IMAGE_EXTENSIONS } from '@codexveil/validation';
import {
  FolderPlus,
  ImageUp,
  Map as MapIcon,
  Package,
  Pencil,
  Plus,
  Skull,
  StickyNote,
  Trash2,
  UserRound,
} from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SelectField, TextareaField, TextField } from '@/components/ui/field';
import { MenuButton } from '@/components/ui/menu';
import { Modal } from '@/components/ui/modal';
import { EmptyState } from '@/components/ui/states';
import { useConfirm } from '@/components/ui/use-confirm';
import { useToast } from '@/components/ui/toast';
import { ZoomableImage } from '@/components/ui/zoomable-image';
import { failureMessage } from '@/lib/client-errors';
import { prepareImage } from '@/lib/images';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { NameForm, ShelfSection, useOpenSections } from './npc-shelf';
import { useQuickShare } from './quick-share';

export type ShelfSourceKind = 'npc' | 'ficha' | 'item' | 'mapa';
/** Algo da campanha que pode ir para uma pasta. */
export interface ShelfSource {
  kind: ShelfSourceKind;
  id: string;
  name: string;
  detail: string;
  href: string;
  imageUrl: string | null;
}

const ADD_KINDS: { value: ShelfSourceKind | 'imagem' | 'nota'; label: string }[] = [
  { value: 'npc', label: 'NPC ou inimigo (ficha básica)' },
  { value: 'ficha', label: 'Ficha completa (NPC ou personagem)' },
  { value: 'item', label: 'Item' },
  { value: 'mapa', label: 'Mapa' },
  { value: 'imagem', label: 'Imagem do computador' },
  { value: 'nota', label: 'Anotação' },
];
const ICONS: Record<ShelfSourceKind, ReactNode> = {
  npc: <Skull className="h-6 w-6" aria-hidden="true" />,
  ficha: <UserRound className="h-6 w-6" aria-hidden="true" />,
  item: <Package className="h-6 w-6" aria-hidden="true" />,
  mapa: <MapIcon className="h-6 w-6" aria-hidden="true" />,
};

/** Aba Personalizada: pastas com o nome que o mestre quiser e, dentro, o que ele quiser. */
export function CustomShelf({
  campaignId,
  folders,
  sources,
  images,
  shares,
  canManage,
}: {
  campaignId: string;
  folders: LibraryFolder[];
  sources: ShelfSource[];
  shares: LibraryShares;
  /** Endereços assinados das imagens soltas. */
  images: Record<string, string>;
  canManage: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [confirm, dialog] = useConfirm();
  const { isOpen, toggle } = useOpenSections(`pastas:${campaignId}`);
  const sharing = useQuickShare(campaignId);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [adding, setAdding] = useState<LibraryFolder | null>(null);
  const [editing, setEditing] = useState<LibraryEntry | null>(null);
  const client = () => getSupabaseBrowserClient();

  const run = async (work: () => Promise<unknown>, done: string): Promise<boolean> => {
    try {
      await work();
      toast({ tone: 'success', title: done });
      router.refresh();
      return true;
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'Não deu certo',
        description: failureMessage(error, 'Tente novamente.'),
      });
      return false;
    }
  };

  const sourceOf = (entry: LibraryEntry) => {
    const id = entry.creatureId ?? entry.characterId ?? entry.itemId ?? entry.mapId;
    return id ? (sources.find((source) => source.id === id) ?? null) : null;
  };
  const move = (entryId: string, folder: LibraryFolder) =>
    void run(
      () => updateLibraryEntry(client(), entryId, { folderId: folder.id }),
      `Movido para “${folder.name}”.`,
    );
  const remove = async (entry: LibraryEntry, name: string) => {
    if (
      !(await confirm({
        title: `Tirar “${name}” da pasta?`,
        description: sourceOf(entry)
          ? 'Sai só desta pasta. O original continua na Biblioteca.'
          : 'O original será apagado. Uma cópia já liberada continua em Revelações.',
        confirmLabel: 'Tirar',
      }))
    )
      return;
    const ok = await run(() => removeLibraryEntry(client(), entry.id), 'Tirado da pasta.');
    // A imagem enviada por aqui não é usada em mais nenhum lugar.
    if (ok && entry.imagePath)
      await client().storage.from(CAMPAIGN_MEDIA_BUCKET).remove([entry.imagePath]);
  };

  const renderEntry = (entry: LibraryEntry, folder: LibraryFolder) => {
    const source = sourceOf(entry);
    const image = source?.imageUrl ?? (entry.imagePath ? (images[entry.imagePath] ?? null) : null);
    const name =
      entry.title || source?.name || (entry.imagePath ? 'Imagem' : 'Item que não existe mais');
    const kind = source
      ? { npc: 'NPC/Inimigo', ficha: 'Ficha completa', item: 'Item', mapa: 'Mapa' }[source.kind]
      : entry.imagePath
        ? 'Imagem'
        : 'Anotação';
    const body = (
      <>
        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-wine-950 text-parchment-300">
          {image ? (
            <ZoomableImage src={image} alt={name} className="h-full w-full object-cover" />
          ) : source ? (
            ICONS[source.kind]
          ) : (
            <StickyNote className="h-6 w-6" aria-hidden="true" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-base text-fg-accent">{name}</span>
          {source?.detail ? (
            <span className="block truncate text-xs text-fg-secondary">{source.detail}</span>
          ) : null}
          {entry.body ? (
            <span className="mt-0.5 line-clamp-3 block text-xs whitespace-pre-line text-fg-secondary">
              {entry.body}
            </span>
          ) : null}
          <Badge tone="neutral" className="mt-1">
            {kind}
          </Badge>
        </span>
      </>
    );
    return (
      <li
        key={entry.id}
        draggable={canManage}
        onDragStart={(event) => {
          event.dataTransfer.setData('text/codexveil', entry.id);
          event.dataTransfer.effectAllowed = 'move';
        }}
        className="flex flex-wrap items-start gap-1 rounded-lg border border-line bg-card shadow-card hover:border-parchment-400/40"
      >
        {source ? (
          <Link href={source.href as Route} className="flex min-w-0 flex-1 gap-3 p-3">
            {body}
          </Link>
        ) : (
          <div className="flex min-w-0 flex-1 gap-3 p-3">{body}</div>
        )}
        {canManage ? (
          <div className="p-2">
            <MenuButton
              label={`Opções de ${name}`}
              items={[
                {
                  label: source ? 'Pôr título e anotação' : 'Editar',
                  icon: <Pencil className="h-4 w-4" aria-hidden="true" />,
                  onSelect: () => setEditing(entry),
                },
                ...folders
                  .filter((other) => other.id !== folder.id)
                  .slice(0, 12)
                  .map((other) => ({
                    label: `Mover para “${other.name}”`,
                    onSelect: () => move(entry.id, other),
                  })),
                {
                  label: 'Tirar da pasta',
                  tone: 'danger' as const,
                  icon: <Trash2 className="h-4 w-4" aria-hidden="true" />,
                  onSelect: () => void remove(entry, name),
                },
              ]}
            />
          </div>
        ) : null}
        {canManage ? sharing.control(shares[libraryEntryId(entry)], name) : null}
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {dialog}
      {sharing.dialog}
      <p className="text-sm text-fg-muted">
        Só você vê estas pastas e anotações. Os cartões liberados aparecem na Biblioteca dos
        jogadores. As cópias de imagens e mapas aparecem em Revelações, na aba Sessão.
      </p>
      {canManage ? (
        creating ? (
          <NameForm
            label="Nome da pasta"
            placeholder="Ex.: Assalto ao Konpeki, Pistas do capítulo 2"
            submitLabel="Criar pasta"
            onCancel={() => setCreating(false)}
            onSubmit={async (name) => {
              await run(
                () => createLibraryFolder(client(), campaignId, { kind: 'pasta', name }),
                `Pasta “${name}” criada. Use “Colocar algo” para encher.`,
              );
              setCreating(false);
            }}
          />
        ) : (
          <div>
            <Button
              icon={<FolderPlus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setCreating(true)}
            >
              Nova pasta
            </Button>
          </div>
        )
      ) : null}
      {folders.length === 0 ? (
        <EmptyState
          title="Nenhuma pasta ainda"
          description="Crie a primeira com o nome que quiser e coloque dentro o que vai usar na próxima sessão."
        />
      ) : null}
      {folders.map((folder) =>
        renaming === folder.id ? (
          <div key={folder.id} className="rounded-lg border border-line p-3">
            <NameForm
              label={`Novo nome de ${folder.name}`}
              initial={folder.name}
              submitLabel="Salvar"
              onCancel={() => setRenaming(null)}
              onSubmit={async (name) => {
                await run(
                  () => updateLibraryFolder(client(), folder.id, { name }),
                  'Pasta renomeada.',
                );
                setRenaming(null);
              }}
            />
          </div>
        ) : (
          <ShelfSection
            key={folder.id}
            title={
              folders.find((entry) => entry.id === folder.parentId)
                ? `${folders.find((entry) => entry.id === folder.parentId)!.name} › ${folder.name}`
                : folder.name
            }
            count={folder.entries.length}
            folded={!isOpen(folder.id)}
            onToggle={() => toggle(folder.id)}
            {...(canManage ? { onDrop: (entryId: string) => move(entryId, folder) } : {})}
            actions={
              canManage ? (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Plus className="h-4 w-4" aria-hidden="true" />}
                    onClick={() => setAdding(folder)}
                  >
                    Colocar algo
                  </Button>
                  <MenuButton
                    label={`Opções da pasta ${folder.name}`}
                    items={[
                      {
                        label: 'Renomear',
                        icon: <Pencil className="h-4 w-4" aria-hidden="true" />,
                        onSelect: () => setRenaming(folder.id),
                      },
                      {
                        label: 'Apagar a pasta',
                        tone: 'danger',
                        icon: <Trash2 className="h-4 w-4" aria-hidden="true" />,
                        onSelect: () =>
                          void confirm({
                            title: `Apagar a pasta “${folder.name}”?`,
                            description:
                              'As fichas, os itens e os mapas continuam na Biblioteca. As imagens e anotações desta pasta serão apagadas. As cópias já liberadas continuam em Revelações.',
                            confirmLabel: 'Apagar a pasta',
                          }).then(async (ok) => {
                            if (!ok) return;
                            const paths = folder.entries.flatMap((entry) => entry.imagePath ?? []);
                            const done = await run(
                              () => deleteLibraryFolder(client(), folder.id),
                              'Pasta apagada.',
                            );
                            if (done && paths.length)
                              await client().storage.from(CAMPAIGN_MEDIA_BUCKET).remove(paths);
                          }),
                      },
                    ]}
                  />
                </>
              ) : null
            }
          >
            {canManage
              ? sharing.batch(folder.entries.map((entry) => shares[libraryEntryId(entry)]))
              : null}
            {folder.entries.length ? (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {folder.entries.map((entry) => renderEntry(entry, folder))}
              </ul>
            ) : (
              <p className="text-sm text-fg-muted">
                Pasta vazia. Clique em “Colocar algo” ou arraste de outra pasta.
              </p>
            )}
          </ShelfSection>
        ),
      )}
      {adding ? (
        <AddDialog
          campaignId={campaignId}
          folder={adding}
          sources={sources}
          onClose={() => setAdding(null)}
          onAdd={async (input) => {
            const ok = await run(
              () => addLibraryEntry(client(), adding, input),
              `Guardado em “${adding.name}”.`,
            );
            if (ok) setAdding(null);
            return ok;
          }}
        />
      ) : null}
      {editing ? (
        <NoteDialog
          entry={editing}
          onClose={() => setEditing(null)}
          onSave={async (values) => {
            if (await run(() => updateLibraryEntry(client(), editing.id, values), 'Salvo.'))
              setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}

/** Escolhe o que entra na pasta: algo da campanha, uma imagem ou uma anotação. */
function AddDialog({
  campaignId,
  folder,
  sources,
  onAdd,
  onClose,
}: {
  campaignId: string;
  folder: LibraryFolder;
  sources: ShelfSource[];
  onAdd: (input: LibraryEntryInput) => Promise<boolean>;
  onClose: () => void;
}) {
  const id = useId();
  const { toast } = useToast();
  const [kind, setKind] = useState<(typeof ADD_KINDS)[number]['value']>('npc');
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const inside = new Set(
    folder.entries.flatMap((entry) => [
      entry.creatureId,
      entry.characterId,
      entry.itemId,
      entry.mapId,
    ]),
  );
  const term = search.trim().toLocaleLowerCase('pt-BR');
  const options = sources.filter(
    (source) =>
      source.kind === kind &&
      !inside.has(source.id) &&
      (!term || source.name.toLocaleLowerCase('pt-BR').includes(term)),
  );
  const add = async (input: LibraryEntryInput) => {
    setBusy(true);
    const ok = await onAdd(input);
    setBusy(false);
    return ok;
  };
  const upload = async (file: File) => {
    setBusy(true);
    const bucket = getSupabaseBrowserClient().storage.from(CAMPAIGN_MEDIA_BUCKET);
    const prepared = await prepareImage(file, 'map');
    if (!prepared.ok) {
      toast({ tone: 'danger', title: 'Imagem recusada', description: prepared.message });
      setBusy(false);
      return;
    }
    const path = campaignMapPath(
      campaignId,
      `${crypto.randomUUID()}.${IMAGE_EXTENSIONS[prepared.mimeType]}`,
    );
    const { error } = await bucket.upload(path, prepared.file, { contentType: prepared.mimeType });
    if (error) {
      toast({
        tone: 'danger',
        title: 'A imagem não foi enviada',
        description: failureMessage(error, 'Tente novamente.'),
      });
      setBusy(false);
      return;
    }
    const ok = await add({
      imagePath: path,
      title: title.trim() || file.name.replace(/\.\w+$/, '').slice(0, 120),
    });
    if (!ok) await bucket.remove([path]);
  };
  return (
    <Modal open onClose={onClose} title={`Colocar em “${folder.name}”`} busy={busy}>
      <div className="flex flex-col gap-4">
        <SelectField
          id={`${id}-tipo`}
          label="O que é?"
          value={kind}
          onChange={(event) => setKind(event.target.value as typeof kind)}
        >
          {ADD_KINDS.map((entry) => (
            <option key={entry.value} value={entry.value}>
              {entry.label}
            </option>
          ))}
        </SelectField>
        {kind === 'imagem' ? (
          <>
            <TextField
              id={`${id}-titulo`}
              label="Título (opcional)"
              maxLength={120}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              aria-label="Escolher imagem"
              onChange={(event) => event.target.files?.[0] && void upload(event.target.files[0])}
            />
            <Button
              loading={busy}
              icon={<ImageUp className="h-4 w-4" aria-hidden="true" />}
              onClick={() => fileRef.current?.click()}
            >
              Escolher imagem (PNG, JPEG ou WebP)
            </Button>
          </>
        ) : kind === 'nota' ? (
          <>
            <TextField
              id={`${id}-titulo`}
              label="Título"
              required
              maxLength={120}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <TextareaField
              id={`${id}-texto`}
              label="Texto"
              rows={4}
              maxLength={4000}
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
            <Button
              loading={busy}
              disabled={!title.trim()}
              onClick={() => void add({ title: title.trim(), body })}
            >
              Guardar anotação
            </Button>
          </>
        ) : (
          <>
            <TextField
              id={`${id}-busca`}
              label="Buscar"
              value={search}
              placeholder="Digite o nome"
              onChange={(event) => setSearch(event.target.value)}
            />
            <ul className="flex max-h-72 flex-col divide-y divide-line overflow-y-auto rounded-md border border-line">
              {options.map((source) => (
                <li key={source.id}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void add(
                        source.kind === 'npc'
                          ? { creatureId: source.id }
                          : source.kind === 'ficha'
                            ? { characterId: source.id }
                            : source.kind === 'item'
                              ? { itemId: source.id }
                              : { mapId: source.id },
                      )
                    }
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-hover"
                  >
                    <span className="min-w-0 truncate text-fg">{source.name}</span>
                    <span className="shrink-0 text-xs text-fg-muted">{source.detail}</span>
                  </button>
                </li>
              ))}
              {options.length ? null : (
                <li className="px-3 py-2 text-sm text-fg-muted">
                  {term ? 'Nada com esse nome.' : 'Nada deste tipo fora da pasta.'}
                </li>
              )}
            </ul>
          </>
        )}
      </div>
    </Modal>
  );
}

function NoteDialog({
  entry,
  onSave,
  onClose,
}: {
  entry: LibraryEntry;
  onSave: (values: { title: string; body: string }) => Promise<void>;
  onClose: () => void;
}) {
  const id = useId();
  const [title, setTitle] = useState(entry.title);
  const [body, setBody] = useState(entry.body);
  const note =
    !entry.creatureId && !entry.characterId && !entry.itemId && !entry.mapId && !entry.imagePath;
  return (
    <Modal open onClose={onClose} title="Título e anotação">
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void onSave({ title: title.trim(), body });
        }}
      >
        <TextField
          id={`${id}-titulo`}
          label={note ? 'Título' : 'Título (vazio usa o nome original)'}
          maxLength={120}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <TextareaField
          id={`${id}-texto`}
          label="Anotação"
          rows={4}
          maxLength={4000}
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
        <Button type="submit" disabled={note && !title.trim()}>
          Salvar
        </Button>
      </form>
    </Modal>
  );
}
