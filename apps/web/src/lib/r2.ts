import { createHash, createHmac } from 'node:crypto';
import { r2Config } from '@/lib/env';

/**
 * Cloudflare R2 (bucket privado dos vídeos). Só no servidor: a chave assina endereços temporários
 * (S3 SigV4 na query) e nunca vai para o navegador, para o app nem para log.
 */

export interface R2Config {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** O R2 usa sempre `auto`. */
  region?: string;
}

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');
const hmac = (key: Buffer | string, text: string) =>
  createHmac('sha256', key).update(text).digest();
const encode = (text: string) =>
  encodeURIComponent(text).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );

/** Endereço assinado para um método e um arquivo. `headers` entram na assinatura. */
export function signR2Url(
  config: R2Config,
  input: {
    method: 'GET' | 'PUT' | 'HEAD' | 'DELETE';
    key: string;
    expiresIn: number;
    headers?: Record<string, string>;
  },
  now = new Date(),
): string {
  const base = new URL(config.endpoint);
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const day = stamp.slice(0, 8);
  const region = config.region ?? 'auto';
  const scope = `${day}/${region}/s3/aws4_request`;
  const headers = Object.entries({ ...input.headers, host: base.host })
    .map(([name, value]) => [name.toLowerCase(), value.trim()] as const)
    .sort(([a], [b]) => (a < b ? -1 : 1));
  const signedHeaders = headers.map(([name]) => name).join(';');
  const path = `/${[config.bucket, ...input.key.split('/')].filter(Boolean).map(encode).join('/')}`;
  const query = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${config.accessKeyId}/${scope}`],
    ['X-Amz-Date', stamp],
    ['X-Amz-Expires', String(input.expiresIn)],
    ['X-Amz-SignedHeaders', signedHeaders],
  ]
    .map(([name, value]) => `${encode(name!)}=${encode(value!)}`)
    .join('&');
  const canonical = [
    input.method,
    path,
    query,
    ...headers.map(([name, value]) => `${name}:${value}`),
    '',
    signedHeaders,
    'UNSIGNED-PAYLOAD',
  ].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', stamp, scope, sha256(canonical)].join('\n');
  const key = [region, 's3', 'aws4_request'].reduce<Buffer>(
    (current, part) => hmac(current, part),
    hmac(`AWS4${config.secretAccessKey}`, day),
  );
  const signature = createHmac('sha256', key).update(toSign).digest('hex');
  return `${base.origin}${path}?${query}&X-Amz-Signature=${signature}`;
}

export class R2Unavailable extends Error {
  constructor() {
    super('O armazenamento de vídeo não está ligado neste ambiente.');
  }
}

function config(): R2Config {
  const value = r2Config();
  if (!value) throw new R2Unavailable();
  return value;
}

/** Endereço para o navegador (ou a Moon) mandar o arquivo direto, com tipo e tamanho exatos. */
export const uploadUrl = (key: string, contentType: string, size: number, expiresIn: number) =>
  signR2Url(config(), {
    method: 'PUT',
    key,
    expiresIn,
    headers: { 'content-type': contentType, 'content-length': String(size) },
  });

/** Endereço temporário para tocar o vídeo. */
export const playbackUrl = (key: string, expiresIn: number) =>
  signR2Url(config(), { method: 'GET', key, expiresIn });

/** Tamanho do arquivo no bucket, ou `null` quando ele não está lá. */
export async function objectSize(key: string): Promise<number | null> {
  const response = await fetch(signR2Url(config(), { method: 'HEAD', key, expiresIn: 60 }), {
    method: 'HEAD',
    cache: 'no-store',
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`O R2 respondeu ${response.status} ao conferir o vídeo.`);
  return Number(response.headers.get('content-length') ?? 0);
}

/** Apaga o arquivo (o R2 responde 204 também quando ele já não existe). */
export async function deleteObject(key: string): Promise<void> {
  const response = await fetch(signR2Url(config(), { method: 'DELETE', key, expiresIn: 60 }), {
    method: 'DELETE',
    cache: 'no-store',
  });
  if (!response.ok && response.status !== 404)
    throw new Error(`O R2 respondeu ${response.status} ao apagar o vídeo.`);
}
