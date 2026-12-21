import type { AudioProcessorOptions, Track, TrackProcessor } from 'livekit-client';
import type { RnnoiseWorkletNode } from '@sapphi-red/web-noise-suppressor';
import { createRnnoiseNode, supportsRnnoise } from './rnnoise-processor';

/**
 * Efeitos de voz do mestre na call. Tudo roda no navegador do mestre (Web Audio) antes de o áudio
 * sair: o LiveKit recebe uma faixa só, já com o efeito, então não há custo nem minuto extra da
 * call. Os jogadores ouvem a voz processada e não veem o controle.
 */
export const VOICE_EFFECTS = [
  { id: 'normal', label: 'Voz normal', hint: 'Sem efeito.' },
  { id: 'robo', label: 'Robô / vilão metálico', hint: 'Voz metálica e grave, de máquina.' },
  { id: 'monstro', label: 'Grave de monstro', hint: 'Bem mais grave e encorpada.' },
  { id: 'criatura', label: 'Agudo de criatura', hint: 'Fina e aguda, de bicho pequeno.' },
  { id: 'demonio', label: 'Distorcido / demônio', hint: 'Grave, rasgada e sombria.' },
  { id: 'caverna', label: 'Eco de caverna', hint: 'Ecoando ao longe.' },
  { id: 'radio', label: 'Rádio / comunicador', hint: 'Abafada e chiada, de rádio.' },
  { id: 'telefone', label: 'Telefone antigo', hint: 'Fina, sem graves, de telefone.' },
  { id: 'fantasma', label: 'Sussurro fantasma', hint: 'Etérea, sem corpo, com eco.' },
  { id: 'megafone', label: 'Megafone', hint: 'Estourada e alta, de megafone.' },
  { id: 'agua', label: 'Voz debaixo d’água', hint: 'Abafada e ondulando.' },
] as const;

export type VoiceEffectId = (typeof VOICE_EFFECTS)[number]['id'];

export function isVoiceEffect(value: unknown): value is VoiceEffectId {
  return VOICE_EFFECTS.some((effect) => effect.id === value);
}

interface Chain {
  input: AudioNode;
  output: AudioNode;
  stop: () => void;
}

/** Curva de saturação: `amount` maior distorce mais. */
function distortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const curve = new Float32Array(samples);
  for (let index = 0; index < samples; index += 1) {
    const x = (index * 2) / samples - 1;
    curve[index] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

function filter(context: BaseAudioContext, type: BiquadFilterType, frequency: number, q = 0.7) {
  const node = context.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  return node;
}

function gain(context: BaseAudioContext, value: number) {
  const node = context.createGain();
  node.gain.value = value;
  return node;
}

function shaper(context: BaseAudioContext, amount: number) {
  const node = context.createWaveShaper();
  node.curve = distortionCurve(amount);
  node.oversample = '4x';
  return node;
}

/**
 * Mudança de tom sem mudar a velocidade: duas linhas de atraso moduladas por rampas, cruzadas
 * suavemente (técnica clássica de pitch shift em Web Audio). `offset` > 0 sobe, < 0 desce.
 */
function pitchShifter(context: BaseAudioContext, offset: number): Chain {
  const bufferTime = 0.1;
  const fadeTime = 0.05;
  const delayTime = 0.1;
  const rate = context.sampleRate;
  const rampBuffer = (shiftUp: boolean) => {
    const length1 = Math.round(bufferTime * rate);
    const length = length1 + Math.round((bufferTime - 2 * fadeTime) * rate);
    const buffer = context.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length1; index += 1)
      data[index] = shiftUp ? (length1 - index) / length : index / length1;
    return buffer;
  };
  const fadeBuffer = () => {
    const length1 = Math.round(bufferTime * rate);
    const length = length1 + Math.round((bufferTime - 2 * fadeTime) * rate);
    const fadeLength = Math.round(fadeTime * rate);
    const buffer = context.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length1; index += 1) {
      data[index] =
        index < fadeLength
          ? Math.sqrt(index / fadeLength)
          : index >= length1 - fadeLength
            ? Math.sqrt(1 - (index - (length1 - fadeLength)) / fadeLength)
            : 1;
    }
    return buffer;
  };
  const loop = (buffer: AudioBuffer) => {
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.loop = true;
    return node;
  };
  const up = offset > 0;
  const ramp = rampBuffer(up);
  const fades = fadeBuffer();
  const input = gain(context, 1);
  const output = gain(context, 1);
  const mods = [loop(ramp), loop(ramp)];
  const depth = [gain(context, 0.5 * delayTime * Math.abs(offset)), gain(context, 0.5 * delayTime * Math.abs(offset))];
  const delays = [context.createDelay(1), context.createDelay(1)];
  const faders = [loop(fades), loop(fades)];
  const mixes = [gain(context, 0), gain(context, 0)];
  for (let side = 0; side < 2; side += 1) {
    mods[side]!.connect(depth[side]!).connect(delays[side]!.delayTime);
    faders[side]!.connect(mixes[side]!.gain);
    input.connect(delays[side]!).connect(mixes[side]!).connect(output);
  }
  const start = context.currentTime + 0.05;
  const second = start + bufferTime - fadeTime;
  mods[0]!.start(start);
  faders[0]!.start(start);
  mods[1]!.start(second);
  faders[1]!.start(second);
  return {
    input,
    output,
    stop: () => [...mods, ...faders].forEach((node) => node.stop()),
  };
}

/** Eco com repetição que vai sumindo; `tone` abafa as repetições. */
function echo(context: BaseAudioContext, time: number, feedback: number, wet: number, tone = 2500): Chain {
  const input = gain(context, 1);
  const output = gain(context, 1);
  const delay = context.createDelay(2);
  delay.delayTime.value = time;
  const back = gain(context, feedback);
  const damp = filter(context, 'lowpass', tone);
  const send = gain(context, wet);
  input.connect(output);
  input.connect(delay);
  delay.connect(damp).connect(back).connect(delay);
  damp.connect(send).connect(output);
  return { input, output, stop: () => undefined };
}

function series(...chains: Chain[]): Chain {
  for (let index = 0; index < chains.length - 1; index += 1)
    chains[index]!.output.connect(chains[index + 1]!.input);
  return {
    input: chains[0]!.input,
    output: chains.at(-1)!.output,
    stop: () => chains.forEach((chain) => chain.stop()),
  };
}

function nodes(...list: AudioNode[]): Chain {
  for (let index = 0; index < list.length - 1; index += 1) list[index]!.connect(list[index + 1]!);
  return { input: list[0]!, output: list.at(-1)!, stop: () => undefined };
}

/** Modulação em anel (voz de robô): multiplica a voz por uma onda grave. */
function ringModulator(context: BaseAudioContext, frequency: number, mix: number): Chain {
  const input = gain(context, 1);
  const output = gain(context, 1);
  const dry = gain(context, 1 - mix);
  const ring = gain(context, 0);
  const carrier = context.createOscillator();
  carrier.type = 'sine';
  carrier.frequency.value = frequency;
  const depth = gain(context, mix);
  carrier.connect(depth).connect(ring.gain);
  input.connect(dry).connect(output);
  input.connect(ring).connect(output);
  carrier.start();
  return { input, output, stop: () => carrier.stop() };
}

/** Ondulação de abafado (debaixo d'água): um oscilador lento mexe no filtro. */
function wobble(context: BaseAudioContext): Chain {
  const lowpass = filter(context, 'lowpass', 650, 4);
  const lfo = context.createOscillator();
  lfo.frequency.value = 0.7;
  const depth = gain(context, 260);
  lfo.connect(depth).connect(lowpass.frequency);
  lfo.start();
  return { input: lowpass, output: lowpass, stop: () => lfo.stop() };
}

/** Monta a cadeia do efeito. `normal` devolve uma passagem direta. */
export function buildVoiceEffect(context: BaseAudioContext, effect: VoiceEffectId): Chain {
  const level = (value: number) => nodes(gain(context, value));
  const compressor = () => {
    const node = context.createDynamicsCompressor();
    node.threshold.value = -24;
    node.ratio.value = 6;
    return nodes(node);
  };
  switch (effect) {
    case 'robo':
      return series(
        pitchShifter(context, -0.2),
        ringModulator(context, 48, 0.75),
        echo(context, 0.012, 0.55, 0.6, 6000),
        nodes(shaper(context, 8)),
        compressor(),
        level(1.1),
      );
    case 'monstro':
      return series(
        pitchShifter(context, -0.55),
        nodes(filter(context, 'lowshelf', 220), filter(context, 'lowpass', 3200)),
        compressor(),
        level(1.4),
      );
    case 'criatura':
      return series(pitchShifter(context, 0.55), nodes(filter(context, 'highpass', 250)), level(1));
    case 'demonio':
      return series(
        pitchShifter(context, -0.7),
        nodes(shaper(context, 40), filter(context, 'lowpass', 2400)),
        echo(context, 0.08, 0.3, 0.35, 1500),
        compressor(),
        level(0.9),
      );
    case 'caverna':
      return series(echo(context, 0.32, 0.5, 0.55, 2200), level(1));
    case 'radio':
      return series(
        nodes(
          filter(context, 'highpass', 450),
          filter(context, 'lowpass', 2800),
          filter(context, 'peaking', 1600, 1.2),
          shaper(context, 25),
        ),
        compressor(),
        level(0.9),
      );
    case 'telefone':
      return series(
        nodes(
          filter(context, 'highpass', 500, 1),
          filter(context, 'highpass', 500, 1),
          filter(context, 'lowpass', 3000, 1),
          filter(context, 'lowpass', 3000, 1),
          shaper(context, 6),
        ),
        compressor(),
        level(1.2),
      );
    case 'fantasma':
      return series(
        pitchShifter(context, 0.18),
        nodes(filter(context, 'highpass', 900)),
        echo(context, 0.18, 0.45, 0.6, 4000),
        level(1.3),
      );
    case 'megafone':
      return series(
        nodes(
          filter(context, 'highpass', 700),
          filter(context, 'lowpass', 4200),
          filter(context, 'peaking', 2000, 1),
          shaper(context, 60),
        ),
        compressor(),
        level(0.8),
      );
    case 'agua':
      return series(wobble(context), echo(context, 0.06, 0.35, 0.4, 800), level(1.4));
    case 'normal':
      return level(1);
  }
}

/**
 * Processador do LiveKit: microfone → (redução de ruído, se ligada) → efeito → faixa publicada.
 * Trocar de efeito é trocar o processador (`setProcessor`), sem sair da call.
 */
export class VoiceEffectProcessor implements TrackProcessor<Track.Kind.Audio, AudioProcessorOptions> {
  name = 'codexveil-voz';
  processedTrack?: MediaStreamTrack;
  private context?: AudioContext;
  private source?: MediaStreamAudioSourceNode;
  private denoiser?: RnnoiseWorkletNode;
  private chain?: Chain;
  private readonly effect: VoiceEffectId;
  private readonly denoise: boolean;

  constructor(effect: VoiceEffectId, denoise: boolean) {
    this.effect = effect;
    this.denoise = denoise;
  }

  async init({ track }: AudioProcessorOptions): Promise<void> {
    const context = new AudioContext({ sampleRate: 48000 });
    const source = context.createMediaStreamSource(new MediaStream([track]));
    let head: AudioNode = source;
    if (this.denoise && supportsRnnoise()) {
      try {
        this.denoiser = await createRnnoiseNode(context);
        head = head.connect(this.denoiser);
      } catch {
        // Sem RNNoise: o efeito sai mesmo assim.
      }
    }
    const chain = buildVoiceEffect(context, this.effect);
    const destination = context.createMediaStreamDestination();
    head.connect(chain.input);
    chain.output.connect(destination);
    if (context.state === 'suspended') await context.resume();
    this.context = context;
    this.source = source;
    this.chain = chain;
    this.processedTrack = destination.stream.getAudioTracks()[0];
  }

  async restart(options: AudioProcessorOptions): Promise<void> {
    await this.destroy();
    await this.init(options);
  }

  async destroy(): Promise<void> {
    this.chain?.stop();
    this.source?.disconnect();
    this.denoiser?.destroy();
    this.denoiser?.disconnect();
    await this.context?.close().catch(() => undefined);
    this.context = undefined;
    this.source = undefined;
    this.denoiser = undefined;
    this.chain = undefined;
    this.processedTrack = undefined;
  }
}

/**
 * Prévia só para o mestre: abre o microfone à parte e toca a voz com o efeito no alto-falante
 * dele (de preferência num fone, para não microfonar). Devolve a função que para a prévia.
 */
export async function startVoicePreview(effect: VoiceEffectId, deviceId?: string): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { ...(deviceId ? { deviceId } : {}), echoCancellation: true, noiseSuppression: true },
  });
  const context = new AudioContext({ sampleRate: 48000 });
  const source = context.createMediaStreamSource(stream);
  const chain = buildVoiceEffect(context, effect);
  source.connect(chain.input);
  chain.output.connect(context.destination);
  if (context.state === 'suspended') await context.resume();
  return () => {
    chain.stop();
    source.disconnect();
    stream.getTracks().forEach((track) => track.stop());
    void context.close().catch(() => undefined);
  };
}
