/** Envio de vídeo pelo navegador: confere o arquivo, tira a miniatura e manda direto ao armazenamento. */

const decimals = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${decimals.format(bytes / 1024 ** 3)} GB`;
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export class VideoRequestError extends Error {
  override name = 'VideoRequestError';
}

/** Chama as rotas de vídeo do site; o erro já vem em pt-BR do servidor. */
export async function videoRequest<T>(
  path: string,
  method: 'GET' | 'POST' | 'DELETE',
  body?: unknown,
): Promise<T> {
  const response = await fetch(path, {
    method,
    cache: 'no-store',
    ...(body === undefined
      ? {}
      : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  }).catch(() => {
    throw new VideoRequestError('Sem conexão com o Codexveil. Confira a internet e tente de novo.');
  });
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !data)
    throw new VideoRequestError(data?.error ?? 'Não deu certo agora. Tente de novo em instantes.');
  return data;
}

type Probe =
  { ok: true; duration: number | null; thumbnail: string | null } | { ok: false; message: string };

/** Abre o arquivo aqui mesmo: se este navegador não toca, o dos jogadores também não vai tocar. */
export function probeVideo(file: File): Promise<Probe> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  return new Promise<Probe>((resolve) => {
    let duration: number | null = null;
    const finish = (result: Probe) => {
      window.clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      resolve(result);
    };
    // Arquivo que demora demais para abrir segue sem miniatura: não é motivo para recusar.
    const timer = window.setTimeout(() => finish({ ok: true, duration, thumbnail: null }), 15_000);
    video.onerror = () =>
      finish({
        ok: false,
        message:
          'O navegador não conseguiu abrir este vídeo: o arquivo está com defeito ou usa um formato interno que a web não toca. Exporte de novo em MP4 com H.264 (o HandBrake, grátis, faz isso).',
      });
    video.onloadedmetadata = () => {
      duration = Number.isFinite(video.duration) ? video.duration : null;
      if (video.videoWidth === 0)
        return finish({
          ok: false,
          message:
            'O arquivo abre só com som: a imagem usa um formato que a web não toca (provavelmente H.265). Exporte de novo em MP4 com H.264.',
        });
      // Um pouco para dentro do vídeo: o primeiro quadro costuma ser preto.
      video.currentTime = Math.min(1, (duration ?? 2) / 3);
    };
    video.onseeked = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = Math.max(1, Math.round((320 * video.videoHeight) / video.videoWidth));
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = canvas.toDataURL('image/jpeg', 0.7);
      finish({ ok: true, duration, thumbnail: image.length < 80_000 ? image : null });
    };
    video.src = url;
  });
}

/** O navegador não conseguiu nem falar com o armazenamento: quase sempre falta o CORS do bucket. */
export class StorageBlockedError extends VideoRequestError {}

/** PUT direto no endereço assinado, com progresso (o `fetch` não informa o de envio). */
export function sendVideo(
  url: string,
  headers: Record<string, string>,
  file: File,
  onProgress: (fraction: number) => void,
): { done: Promise<'enviado' | 'cancelado'>; cancel: () => void } {
  const request = new XMLHttpRequest();
  const done = new Promise<'enviado' | 'cancelado'>((resolve, reject) => {
    let started = false;
    request.upload.onprogress = (event) => {
      started ||= event.loaded > 0;
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    request.onload = () =>
      request.status >= 200 && request.status < 300
        ? resolve('enviado')
        : reject(
            new VideoRequestError(
              `O armazenamento recusou o vídeo (código ${request.status}). Tente de novo; se repetir, avise quem cuida do Codexveil.`,
            ),
          );
    request.onerror = () =>
      reject(
        started
          ? new VideoRequestError(
              'A conexão com o armazenamento de vídeo caiu no meio do envio. Confira a internet e envie de novo.',
            )
          : new StorageBlockedError(
              'O armazenamento de vídeo recusou o envio antes de começar. Se a sua internet está funcionando, falta liberar o envio pelo site no armazenamento.',
            ),
      );
    request.onabort = () => resolve('cancelado');
  });
  request.open('PUT', url);
  for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
  request.send(file);
  return { done, cancel: () => request.abort() };
}
