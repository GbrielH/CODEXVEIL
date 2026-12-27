'use client';

import { Mic, VideoOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CheckboxField, SelectField } from '@/components/ui/field';
import { mediaErrorMessage } from '@/lib/call-errors';

/** Como a pessoa entra na call. Sem id de aparelho, vale o padrão do sistema. */
export interface CallMediaChoice {
  microphone: boolean;
  microphoneId: string | null;
  camera: boolean;
  cameraId: string | null;
}

export const defaultCallMedia: CallMediaChoice = {
  microphone: true,
  microphoneId: null,
  camera: false,
  cameraId: null,
};

/** Liga um aparelho só para teste: nada sai deste navegador, e ele desliga ao sair da tela. */
function useMediaTest(kind: 'audioinput' | 'videoinput') {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = useRef<MediaStream | null>(null);
  const run = useRef(0);

  const release = useCallback(() => {
    run.current += 1;
    current.current?.getTracks().forEach((track) => track.stop());
    current.current = null;
  }, []);
  useEffect(() => release, [release]);

  const stop = useCallback(() => {
    release();
    setStream(null);
    setStarting(false);
  }, [release]);

  const start = useCallback(
    async (wanted: string | null = null): Promise<boolean> => {
      stop();
      const mine = run.current;
      setError(null);
      setStarting(true);
      const options: MediaTrackConstraints | true = wanted ? { deviceId: { exact: wanted } } : true;
      try {
        const next = await navigator.mediaDevices.getUserMedia(
          kind === 'audioinput' ? { audio: options } : { video: options },
        );
        if (run.current !== mine) {
          next.getTracks().forEach((track) => track.stop());
          return false;
        }
        current.current = next;
        setStream(next);
        setDeviceId(next.getTracks()[0]?.getSettings().deviceId ?? wanted);
        const list = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        if (run.current === mine)
          setDevices(list.filter((device) => device.kind === kind && device.deviceId));
        return true;
      } catch (cause) {
        if (run.current === mine)
          setError(mediaErrorMessage(cause, kind === 'audioinput' ? 'microfone' : 'camera'));
        return false;
      } finally {
        if (run.current === mine) setStarting(false);
      }
    },
    [kind, stop],
  );

  return { stream, devices, deviceId, starting, error, start, stop };
}

/** Volume do microfone, de 0 a 100. */
function useMicLevel(stream: MediaStream | null): number {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (!stream) return;
    const context = new AudioContext();
    void context.resume().catch(() => undefined);
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    const timer = window.setInterval(() => {
      analyser.getByteTimeDomainData(samples);
      const sum = samples.reduce((total, value) => total + ((value - 128) / 128) ** 2, 0);
      setLevel(Math.min(100, Math.round(Math.sqrt(sum / samples.length) * 400)));
    }, 100);
    return () => {
      window.clearInterval(timer);
      void context.close().catch(() => undefined);
    };
  }, [stream]);
  return stream ? level : 0;
}

function DeviceSelect({
  id,
  label,
  devices,
  value,
  onChange,
}: {
  id: string;
  label: string;
  devices: MediaDeviceInfo[];
  value: string | null;
  onChange: (deviceId: string) => void;
}) {
  if (devices.length < 2) return null;
  return (
    <SelectField
      id={id}
      label={label}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
    >
      {devices.map((device, index) => (
        <option key={device.deviceId} value={device.deviceId}>
          {device.label || `${label} ${index + 1}`}
        </option>
      ))}
    </SelectField>
  );
}

/**
 * Antes de entrar: a pessoa confere o microfone e a câmera e decide como entra. O navegador só pede
 * permissão quando ela testa ou liga alguma coisa.
 */
export function CallPreview({
  initial,
  note,
  onJoin,
}: {
  initial: CallMediaChoice;
  note?: string | undefined;
  onJoin: (choice: CallMediaChoice) => void;
}) {
  const mic = useMediaTest('audioinput');
  const camera = useMediaTest('videoinput');
  const [microphoneOn, setMicrophoneOn] = useState(initial.microphone);
  const level = useMicLevel(mic.stream);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (video.current) video.current.srcObject = camera.stream;
  }, [camera.stream]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-4 sm:p-6">
      <div>
        <h2 className="font-display text-xl text-fg">Antes de entrar</h2>
        <p className="mt-1 text-sm text-fg-secondary">
          Confira o som e a imagem. Ninguém ouve nem vê você nesta tela.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg border border-line bg-sunken">
            {camera.stream ? (
              <video
                ref={video}
                autoPlay
                muted
                playsInline
                aria-label="Prévia da sua câmera"
                className="h-full w-full -scale-x-100 object-cover"
              />
            ) : (
              <span className="flex flex-col items-center gap-2 text-sm text-fg-muted">
                <VideoOff className="h-7 w-7" aria-hidden="true" />
                {camera.starting ? 'Abrindo a câmera…' : 'Câmera desligada'}
              </span>
            )}
          </div>
          <CheckboxField
            id="call-preview-camera"
            label="Entrar com a câmera ligada"
            description="Ao marcar, a sua imagem aparece aqui, só para você."
            checked={camera.starting || camera.stream !== null}
            onChange={(event) => {
              if (event.target.checked) void camera.start(camera.deviceId ?? initial.cameraId);
              else camera.stop();
            }}
          />
          {camera.error ? (
            <p role="alert" className="text-sm text-amber-300">
              {camera.error}
            </p>
          ) : null}
          <DeviceSelect
            id="call-preview-camera-device"
            label="Câmera"
            devices={camera.devices}
            value={camera.deviceId}
            onChange={(id) => void camera.start(id)}
          />
        </div>
        <div className="flex flex-col gap-3">
          <CheckboxField
            id="call-preview-mic"
            label="Entrar com o microfone ligado"
            description="Dá para ligar e desligar a qualquer momento dentro da call."
            checked={microphoneOn}
            onChange={(event) => {
              setMicrophoneOn(event.target.checked);
              if (!event.target.checked) mic.stop();
            }}
          />
          <Button
            variant="secondary"
            className="w-fit"
            loading={mic.starting}
            icon={<Mic className="h-4 w-4" aria-hidden="true" />}
            onClick={() =>
              mic.stream ? mic.stop() : void mic.start(mic.deviceId ?? initial.microphoneId)
            }
          >
            {mic.stream ? 'Parar o teste' : 'Testar o microfone'}
          </Button>
          {mic.stream ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-fg-secondary">
                Fale alguma coisa: a barra se mexe quando o microfone ouve você.
              </p>
              <div
                role="meter"
                aria-label="Volume do microfone"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={level}
                className="h-3 overflow-hidden rounded-full border border-line bg-sunken"
              >
                <div className="h-full bg-verdigris-400" style={{ width: `${level}%` }} />
              </div>
            </div>
          ) : null}
          {mic.error ? (
            <p role="alert" className="text-sm text-amber-300">
              {mic.error}
            </p>
          ) : null}
          <DeviceSelect
            id="call-preview-mic-device"
            label="Microfone"
            devices={mic.devices}
            value={mic.deviceId}
            onChange={(id) => void mic.start(id)}
          />
        </div>
      </div>
      {note ? <p className="text-sm text-fg-secondary">{note}</p> : null}
      <Button
        size="lg"
        disabled={camera.starting}
        className="w-full sm:w-fit"
        onClick={() =>
          onJoin({
            microphone: microphoneOn,
            microphoneId: mic.deviceId ?? initial.microphoneId,
            camera: camera.stream !== null,
            cameraId: camera.deviceId ?? initial.cameraId,
          })
        }
      >
        Entrar na call
      </Button>
    </div>
  );
}
