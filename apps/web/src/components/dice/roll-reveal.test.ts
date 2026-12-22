import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectRoll, isTaken, revealRoll, rollingRoll, waitRevealed } from './roll-reveal';

const page: Record<string, string> = {};

async function settled(promise: Promise<void>) {
  let done = false;
  void promise.then(() => (done = true));
  await vi.advanceTimersByTimeAsync(0);
  return () => done;
}

describe('resultado só depois da animação', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('document', { documentElement: { dataset: page } });
    vi.stubGlobal('window', { setTimeout, clearTimeout });
    page.diceTray = 'on';
    delete page.diceTable;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('espera os dados pararem, por mais que demorem', async () => {
    const done = await settled(waitRevealed('lenta'));
    rollingRoll('lenta');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(done()).toBe(false);
    revealRoll('lenta');
    await vi.advanceTimersByTimeAsync(0);
    expect(done()).toBe(true);
  });

  it('não prende quando ninguém pega a rolagem', async () => {
    const done = await settled(waitRevealed('perdida'));
    expect(done()).toBe(false);
    await vi.advanceTimersByTimeAsync(6_100);
    expect(done()).toBe(true);
  });

  it('sem caixinha nem mesa, sai na hora; a mesa não segura a secreta', async () => {
    delete page.diceTray;
    expect((await settled(waitRevealed('sem-dados')))()).toBe(true);
    page.diceTable = 'on';
    expect((await settled(waitRevealed('secreta', true)))()).toBe(true);
    expect((await settled(waitRevealed('aberta')))()).toBe(false);
  });

  it('o que já apareceu não volta a sumir', async () => {
    revealRoll('velha');
    expectRoll('velha');
    rollingRoll('velha');
    expect((await settled(waitRevealed('velha')))()).toBe(true);
    expect(isTaken('velha')).toBe(true);
  });
});
