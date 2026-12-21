import type DiceBox from '@3d-dice/dice-box-threejs';
import type { DiceAura } from '@codexveil/validation';
import { diceScreenPositions, startDiceAura } from './aura-fx';
import { watchEphemeral } from '@/components/effects/ephemeral';
import { playAuraBurst } from './aura-media';

/** Quanto tempo os dados de uma rolagem ficam na mesa antes de sumir. */
export const DICE_LIFETIME_MS = 12_000;

/**
 * Limite para esperar os dados pararem: um dado apoiado na borda ou a aba em segundo plano
 * (animação pausada) deixariam a rolagem presa em "Rolando…" para sempre.
 */
const SETTLE_TIMEOUT_MS = 6_000;

/** Partes internas da biblioteca usadas para tirar só os dados de uma rolagem. */
interface DiceBoxInternals {
  diceList: { body?: unknown }[];
  scene: { remove(object: unknown): void };
  world: { removeBody(body: unknown): void };
  renderer: { render(scene: unknown, camera: unknown): void; domElement?: HTMLCanvasElement };
  camera: unknown;
}

/**
 * Joga os dados sem apagar os que já estão na mesa (a rolagem de outra pessoa não some com a
 * sua) e, depois de `lifetimeMs`, tira só os dados desta rolagem.
 */
export async function throwDice(
  box: DiceBox,
  notation: string,
  lifetimeMs = DICE_LIFETIME_MS,
  options: {
    aura?: DiceAura | null;
    critical?: boolean;
    fumble?: boolean;
    /** Quem rolou (a imagem própria do crítico é dele); vazio = a própria conta. */
    owner?: string | null;
  } = {},
): Promise<void> {
  const internals = box as unknown as DiceBoxInternals;
  // Aba escondida durante a jogada: o crítico do fim sairia atrasado e é descartado.
  const live = watchEphemeral();
  const before = new Set(internals.diceList ?? []);
  // Aura (contas de criador): emana dos dados desta rolagem; forte rolando, mais fraca parada.
  const host = internals.renderer?.domElement?.parentElement ?? null;
  let settled: unknown[] | null = null;
  const stopAura =
    options.aura && host
      ? startDiceAura(
          host,
          options.aura,
          () =>
            diceScreenPositions(
              box,
              (settled ?? (internals.diceList ?? []).filter((die) => !before.has(die))).filter(
                (die) => internals.diceList.includes(die as never),
              ),
            ),
          () => (settled ? 0.45 : 1),
        )
      : null;
  let timer = 0;
  await Promise.race([
    (box as unknown as { add(text: string): Promise<unknown> }).add(notation),
    new Promise((resolve) => {
      timer = window.setTimeout(resolve, SETTLE_TIMEOUT_MS);
    }),
  ]).finally(() => window.clearTimeout(timer));
  const mine = (internals.diceList ?? []).filter((die) => !before.has(die));
  settled = mine;
  const fresh = live.stillLive();
  live.stop();
  if (fresh && options.aura && options.critical)
    void playAuraBurst(options.aura, 'critical', options.owner);
  else if (fresh && options.aura && options.fumble)
    void playAuraBurst(options.aura, 'fumble', options.owner);
  window.setTimeout(() => {
    stopAura?.();
    for (const die of mine) {
      const index = internals.diceList.indexOf(die);
      if (index < 0) continue;
      internals.diceList.splice(index, 1);
      internals.scene.remove(die);
      if (die.body) internals.world.removeBody(die.body);
    }
    internals.renderer.render(internals.scene, internals.camera);
  }, lifetimeMs);
}

/** A mesa grande avisa quando os dados de uma rolagem param (o "Crítico!" espera por ela). */
export const TABLE_SETTLED_EVENT = 'codexveil:dados-mesa-parados';
