/**
 * Fotos do personagem e da montaria (O Som das Seis) contra o Supabase REAL: envio pela pasta do
 * personagem, leitura só por quem vê a ficha, troca, remoção e limpeza ao excluir. Mesmas
 * variáveis do `supabase.live.test.ts` (fora delas é ignorado). A imagem é um PNG de 1 pixel,
 * descartável; as contas temporárias e os arquivos são apagados no fim.
 */
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CodexveilClient } from '../../src/client';
import {
  CAMPAIGN_MEDIA_BUCKET,
  createCharacter,
  deleteCharacter,
  removeCharacterMedia,
  saveCharacterSheet,
  setCharacterPortrait,
  signedMediaUrls,
  uploadCharacterImage,
} from '../../src/index';
import type { Database } from '../../src/types.gen';

const url = process.env.CODEXVEIL_LIVE_SUPABASE_URL;
const publishableKey = process.env.CODEXVEIL_LIVE_PUBLISHABLE_KEY;
const secretKey = process.env.CODEXVEIL_LIVE_SECRET_KEY;
const live = Boolean(url && publishableKey && secretKey);

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const password = `Fotos${runId}9x`;
const createdUserIds: string[] = [];

/** PNG de 1×1 pixel. */
const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  ),
  (char) => char.charCodeAt(0),
);

function newClient(key: string): CodexveilClient {
  return createClient<Database>(url ?? '', key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

async function createLiveUser(admin: CodexveilClient, role: string) {
  const email = `codexveil-fotos-${runId}-${role}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: `[TESTE] ${role}` },
  });
  if (error) throw error;
  createdUserIds.push(data.user.id);
  const client = newClient(publishableKey ?? '');
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { id: data.user.id, client };
}

describe.skipIf(!live)('Fotos do personagem e da montaria no Supabase real', () => {
  let admin: CodexveilClient;
  let owner: Awaited<ReturnType<typeof createLiveUser>>;
  let stranger: Awaited<ReturnType<typeof createLiveUser>>;
  let characterId = '';
  let version = 0;
  let portrait = '';
  let mountPhoto = '';
  const sheet = {
    schemaVersion: 1,
    mount: { has: true, name: '[TESTE] Cavalo', imagePath: null as string | null },
  };

  const folder = async () => {
    const { data } = await admin.storage
      .from(CAMPAIGN_MEDIA_BUCKET)
      .list(`characters/${characterId}`, { limit: 100 });
    return (data ?? []).filter((file) => file.id).map((file) => file.name);
  };

  beforeAll(async () => {
    admin = newClient(secretKey ?? '');
    owner = await createLiveUser(admin, 'dona');
    stranger = await createLiveUser(admin, 'estranho');
    characterId = await createCharacter(owner.client, {
      name: '[TESTE] Fotos — apagar',
      systemId: 'som-das-seis',
      campaignId: null,
      sheet,
      resources: [],
    });
  }, 60_000);

  afterAll(async () => {
    if (!admin) return;
    if (characterId) {
      const left = await folder();
      if (left.length)
        await admin.storage
          .from(CAMPAIGN_MEDIA_BUCKET)
          .remove(left.map((name) => `characters/${characterId}/${name}`));
      await admin.from('characters').delete().eq('id', characterId);
    }
    for (const id of createdUserIds) await admin.auth.admin.deleteUser(id);
  }, 60_000);

  it('a dona envia a foto da personagem e a da montaria pela pasta do personagem', async () => {
    portrait = await uploadCharacterImage(
      owner.client,
      characterId,
      PNG,
      'image/png',
      'png',
      'retrato',
    );
    version = await setCharacterPortrait(owner.client, characterId, portrait);
    mountPhoto = await uploadCharacterImage(
      owner.client,
      characterId,
      PNG,
      'image/png',
      'png',
      'montaria',
    );
    const saved = await saveCharacterSheet(owner.client, characterId, version, {
      sheet: { ...sheet, mount: { ...sheet.mount, imagePath: mountPhoto } },
    });
    version = saved.version;
    expect(portrait).toMatch(new RegExp(`^characters/${characterId}/retrato-`));
    expect(mountPhoto).toMatch(new RegExp(`^characters/${characterId}/montaria-`));
    expect((await folder()).length).toBe(2);
  });

  it('quem vê a ficha lê as fotos; um estranho não lê, não envia e não troca', async () => {
    const mine = await signedMediaUrls(owner.client, [portrait, mountPhoto]);
    expect(Object.keys(mine).sort()).toEqual([mountPhoto, portrait].sort());
    const response = await fetch(mine[portrait]!);
    expect(response.status).toBe(200);

    expect(await signedMediaUrls(stranger.client, [portrait, mountPhoto])).toEqual({});
    await expect(
      uploadCharacterImage(stranger.client, characterId, PNG, 'image/png', 'png', 'invasor'),
    ).rejects.toBeDefined();
    await expect(setCharacterPortrait(stranger.client, characterId, null)).rejects.toBeDefined();
    const { data: removed } = await stranger.client.storage
      .from(CAMPAIGN_MEDIA_BUCKET)
      .remove([portrait]);
    expect(removed ?? []).toEqual([]);
    expect((await folder()).length).toBe(2);
  });

  it('a dona troca e remove a foto da montaria', async () => {
    const next = await uploadCharacterImage(
      owner.client,
      characterId,
      PNG,
      'image/png',
      'png',
      'montaria',
    );
    const swapped = await saveCharacterSheet(owner.client, characterId, version, {
      sheet: { ...sheet, mount: { ...sheet.mount, imagePath: next } },
    });
    await owner.client.storage.from(CAMPAIGN_MEDIA_BUCKET).remove([mountPhoto]);
    mountPhoto = next;
    version = swapped.version;
    expect((await folder()).length).toBe(2);

    const cleared = await saveCharacterSheet(owner.client, characterId, version, {
      sheet: { ...sheet, mount: { ...sheet.mount, imagePath: null } },
    });
    await owner.client.storage.from(CAMPAIGN_MEDIA_BUCKET).remove([mountPhoto]);
    version = cleared.version;
    expect((await folder()).length).toBe(1);
  });

  it('excluir o personagem leva todas as imagens da pasta dele', async () => {
    mountPhoto = await uploadCharacterImage(
      owner.client,
      characterId,
      PNG,
      'image/png',
      'png',
      'montaria',
    );
    await deleteCharacter(owner.client, characterId);
    expect(await removeCharacterMedia(owner.client, characterId, [portrait])).toBe(2);
    expect(await folder()).toEqual([]);
  });
});
