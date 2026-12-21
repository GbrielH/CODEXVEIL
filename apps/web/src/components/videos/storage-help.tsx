'use client';

import { CopyButton } from '@/components/ui/copy-button';

/** Regra de CORS do bucket de vídeo, igual à de `docs/DEPLOY.md`, com o endereço deste site. */
const corsRule = (origin: string) =>
  JSON.stringify(
    [
      {
        AllowedOrigins: [origin],
        AllowedMethods: ['PUT', 'GET', 'HEAD'],
        AllowedHeaders: ['content-type'],
        MaxAgeSeconds: 3600,
      },
    ],
    null,
    2,
  );

/** Passo a passo para quem cuida do Codexveil liberar o envio de vídeo pelo navegador. */
export function StorageHelp() {
  const rule = corsRule(window.location.origin);
  return (
    <div className="mt-3 flex flex-col gap-3 text-sm text-fg">
      <p>
        Só quem tem a conta da Cloudflare do Codexveil consegue liberar. É uma vez só, leva uns dois
        minutos:
      </p>
      <ol className="flex list-decimal flex-col gap-1 pl-5">
        <li>
          Entre em <strong>dash.cloudflare.com</strong> e abra <strong>R2</strong> no menu ao lado.
        </li>
        <li>
          Abra o bucket <strong>codexveil-videos</strong> (não o insuma-anexos, que é de outro
          projeto).
        </li>
        <li>
          Vá em <strong>Settings</strong> e procure <strong>CORS Policy</strong>. Toque em Add (ou
          Edit).
        </li>
        <li>Apague o que estiver escrito, cole o texto abaixo e salve.</li>
        <li>Espere um minuto, volte aqui e envie o vídeo de novo.</li>
      </ol>
      <pre className="overflow-x-auto rounded-lg border border-line bg-card p-3 text-xs">
        {rule}
      </pre>
      <div>
        <CopyButton value={rule} label="Copiar o texto para colar" />
      </div>
    </div>
  );
}
