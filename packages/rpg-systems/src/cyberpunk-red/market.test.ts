import { describe, expect, it } from 'vitest';
import {
  acquireItem,
  buildCpBook,
  catalogMatches,
  chromePurchaseCheck,
  CP_MARKET_ALIASES,
  chromeConfirmCopy,
  createDefaultCyberpunkSheet,
  isSideMissing,
  pieceSideLabel,
  purchaseDetail,
  removalNote,
  removeCyberware,
  setCyberwareSide,
  suggestedDetail,
} from './index';

const chrome = (key: string, name: string, data: Record<string, unknown>) => ({
  kind: 'cp_cyberware' as const,
  key,
  name,
  data: {
    group: 'neuralware',
    cost: 500,
    dice: '1d6',
    humanity: 3,
    install: 'clinica',
    uses: 1,
    ...data,
  },
});
const book = buildCpBook([
  chrome('link-neural', 'Link Neural', { gives: 5 }),
  chrome('soquete-para-chipware', 'Soquete para Chipware', { base: 'link-neural' }),
  chrome('chip-de-memoria', 'Chip de Memória', { install: '' }),
  chrome('sandevistan', 'Sandevistan', { base: 'link-neural' }),
  chrome('kerenzikov', 'Kerenzikov', { base: 'link-neural' }),
  chrome('cyberolho', 'Cyberolho', { group: 'cyberoptics', gives: 3 }),
  chrome('dartgun', 'Dartgun', { group: 'cyberoptics', base: 'cyberolho', uses: 3 }),
  chrome('antiofuscante', 'Antiofuscante', {
    group: 'cyberoptics',
    base: 'cyberolho',
    paired: true,
    install: 'loja',
  }),
  chrome('cyberbraco', 'Cyberbraço', { group: 'cyberlimbs', gives: 4, install: 'hospital' }),
  chrome('cyberperna', 'Cyberperna', { group: 'cyberlimbs', gives: 3, install: 'hospital' }),
  chrome('medscanner', 'Medscanner', { group: 'cyberlimbs', base: 'cyberbraco', uses: 2 }),
  chrome('cobertura-de-plastico', 'Cobertura de Plástico', {
    group: 'cyberlimbs',
    base: 'limb',
    uses: 0,
  }),
  chrome('wolvers', 'Wolvers', { group: 'cyberlimbs', flesh: true }),
  chrome('estripadores', 'Estripadores', { group: 'cyberlimbs', flesh: true }),
  chrome('lamina-embutida', 'Lâmina Embutida', { group: 'cyberlimbs', flesh: true }),
]);
const base = () => ({ ...createDefaultCyberpunkSheet(), money: 99999 });
const buy = (sheet: ReturnType<typeof base>, key: string, detail?: string) =>
  acquireItem(sheet, book, {
    kind: 'cp_cyberware',
    key,
    quantity: 1,
    ...(detail ? { detail } : {}),
  });

describe('loja de cromo', () => {
  it('barra a opção sem base e aponta a peça que falta', () => {
    const check = chromePurchaseCheck(base(), book, { key: 'sandevistan' })!;
    expect(check.blocked).toMatch(/Link Neural antes/);
    expect(check.needs).toEqual({ key: 'link-neural', name: 'Link Neural' });
  });
  it('proíbe o segundo speedware e o duplicado', () => {
    let sheet = buy(buy(base(), 'link-neural'), 'sandevistan');
    expect(chromePurchaseCheck(sheet, book, { key: 'sandevistan' })!.blocked).toMatch(/speedware/);
    expect(chromePurchaseCheck(sheet, book, { key: 'kerenzikov' })!.blocked).toMatch(/Sandevistan/);
    expect(chromePurchaseCheck(sheet, book, { key: 'link-neural' })!.blocked).toMatch(/já está/);
    expect(chromePurchaseCheck(sheet, book, { key: 'link-neural' })!.installed).toBe(1);
    sheet = buy(sheet, 'soquete-para-chipware');
    expect(chromePurchaseCheck(sheet, book, { key: 'chip-de-memoria' })!.blocked).toBeNull();
  });
  it('o Chip de Memória vai num soquete, um chip por soquete', () => {
    const sheet = buy(buy(buy(base(), 'link-neural'), 'soquete-para-chipware'), 'chip-de-memoria');
    expect(sheet.cyberware.at(-1)!.host).toBe(sheet.cyberware[1]!.id);
    const full = chromePurchaseCheck(sheet, book, { key: 'chip-de-memoria' })!;
    expect(full.blocked).toMatch(/Cada Soquete/);
    expect(full.needs?.key).toBe('soquete-para-chipware');
  });
  it('mostra os espaços ocupados e o local da cirurgia', () => {
    const sheet = buy(base(), 'cyberolho', 'direito');
    const check = chromePurchaseCheck(sheet, book, { key: 'dartgun' })!;
    expect(check.blocked).toBeNull();
    expect(check.lines.join(' ')).toMatch(/Cyberolho \(direito\): ocupa 3 espaços; ficam 3 de 3/);
    expect(check.lines.join(' ')).toMatch(/Clínica.*incluída no preço/);
    expect(chromePurchaseCheck(buy(sheet, 'dartgun'), book, { key: 'dartgun' })!.blocked).toMatch(
      /Sem espaço livre: Cyberolho/,
    );
  });
  it('peça em par precisa dos dois lados', () => {
    const one = buy(base(), 'cyberolho');
    expect(chromePurchaseCheck(one, book, { key: 'antiofuscante' })!.blocked).toMatch(/dois/);
    const two = buy(base(), 'cyberolho', 'par');
    expect(two.cyberware.map((piece) => piece.side)).toEqual(['direito', 'esquerdo']);
    expect(chromePurchaseCheck(two, book, { key: 'antiofuscante' })!.blocked).toBeNull();
    expect(chromePurchaseCheck(two, book, { key: 'cyberolho' })!.blocked).toMatch(/lugar para 2/);
  });
  it('lado ocupado é barrado; o segundo membro pega o lado livre', () => {
    const sheet = buy(base(), 'cyberbraco', 'esquerdo');
    expect(
      chromePurchaseCheck(sheet, book, { key: 'cyberbraco', detail: 'esquerdo' })!.blocked,
    ).toMatch(/esquerdo já tem/);
    expect(buy(sheet, 'cyberbraco').cyberware.at(-1)!.side).toBe('direito');
  });
  it('liga as opções órfãs quando a base chega', () => {
    const orphan = {
      ...base(),
      cyberware: [
        {
          ...buy(buy(base(), 'link-neural'), 'sandevistan').cyberware[1]!,
          id: 'c9',
          host: '',
        },
      ],
    };
    const check = chromePurchaseCheck(orphan, book, { key: 'link-neural' })!;
    expect(check.lines.join(' ')).toMatch(/esperando esta base: Sandevistan/);
    const linked = buy(orphan, 'link-neural');
    expect(linked.cyberware.find((piece) => piece.id === 'c9')!.host).toBe(linked.cyberware[1]!.id);
  });
  it('EMP 0 barra o jogador e só avisa o mestre', () => {
    const sheet = { ...base(), humanity: { ...base().humanity, current: 5 } };
    const player = chromePurchaseCheck(sheet, book, { key: 'cyberolho' })!;
    expect(player.blocked).toMatch(/não aguenta/);
    expect(player.blocked).not.toMatch(/\d/);
    const gm = chromePurchaseCheck(sheet, book, { key: 'cyberolho' }, { gm: true })!;
    expect(gm.blocked).toBeNull();
    expect(gm.danger).toMatch(/cyberpsicose/);
  });
  it('remoção traz DV, tempo e o membro clonado', () => {
    const arm = removalNote({ key: 'cyberbraco' }, book);
    expect(arm.limb).toBe(true);
    expect(arm.text).toMatch(/DV17, 4 horas/);
    expect(arm.text).toMatch(/1\.000eb/);
    expect(arm.text).toMatch(/clonado/);
    expect(removalNote({ key: 'chip-de-memoria' }, book).text).toMatch(/Ação/);
  });
  it('busca ignora acento, plural e acha por grupo e sinônimo', () => {
    const item = (name: string, groupLabel: string, text = '') => ({
      name,
      groupLabel,
      text,
      facts: '',
    });
    expect(catalogMatches(item('Cyberolho', 'Cyberware: Cyberóptica'), 'olhos')).toBe(true);
    expect(catalogMatches(item('Lâmina Embutida', 'Cyberware: Cybermembros'), 'laminas')).toBe(
      true,
    );
    expect(catalogMatches(item('Frame Linear', 'Cyberware: Borgware'), 'borgware')).toBe(true);
    expect(catalogMatches(item('Agente', 'Equipamento'), 'celular')).toBe(true);
    expect(catalogMatches(item('Agente', 'Equipamento'), 'sandevistan')).toBe(false);
  });

  describe('lado das opções de braço, perna e olho', () => {
    const at = (sheet: ReturnType<typeof base>, key: string, detail?: string) =>
      chromePurchaseCheck(sheet, book, { key, ...(detail ? { detail } : {}) })!;
    const arms = () => buy(base(), 'cyberbraco', 'par');

    it('a compra pede o lado de cada opção', () => {
      const labels = (key: string) =>
        purchaseDetail(book, { kind: 'cp_cyberware', key })?.options.map((item) => item.label);
      expect(labels('medscanner')).toEqual([
        'Braço direito',
        'Braço esquerdo',
        'Par (os dois lados, preço dobrado)',
      ]);
      expect(labels('lamina-embutida')?.[0]).toBe('Perna direita');
      expect(labels('dartgun')?.[1]).toBe('Olho esquerdo');
      expect(labels('cobertura-de-plastico')).toEqual([
        'Braço direito',
        'Braço esquerdo',
        'Perna direita',
        'Perna esquerda',
      ]);
      // Peça em par já vai nos dois; peça sem lado não pergunta.
      expect(labels('antiofuscante')).toBeUndefined();
      expect(labels('sandevistan')).toBeUndefined();
    });
    it('instala no membro do lado escolhido e guarda o lado', () => {
      const sheet = buy(arms(), 'medscanner', 'esquerdo');
      const piece = sheet.cyberware.at(-1)!;
      expect(sheet.cyberware.find((item) => item.id === piece.host)?.side).toBe('esquerdo');
      expect(piece.side).toBe('esquerdo');
      expect(pieceSideLabel(sheet, piece)).toBe('braço esquerdo');
    });
    it('repetir no mesmo lado exige confirmação; no outro lado só avisa', () => {
      const sheet = buy(arms(), 'medscanner', 'esquerdo');
      const again = at(sheet, 'medscanner', 'esquerdo');
      expect(again.blocked).toBeNull();
      expect(again.duplicate).toMatch(/já tem Medscanner no braço esquerdo/);
      expect(chromeConfirmCopy('Medscanner', again).confirmLabel).toBe('Instalar outra igual');
      const other = at(sheet, 'medscanner', 'direito');
      expect(other.duplicate).toBeNull();
      expect(other.lines[0]).toBe(
        'Você já tem Medscanner (braço esquerdo); esta vai em outro lugar: braço direito.',
      );
      // Cheio daquele lado (4 espaços, 2 por peça): não cabe a terceira.
      const full = buy(sheet, 'medscanner', 'esquerdo');
      expect(at(full, 'medscanner', 'esquerdo').blocked).toMatch(/Cyberbraço \(esquerdo\)/);
      expect(suggestedDetail(sheet, book, { kind: 'cp_cyberware', key: 'medscanner' })).toBe(
        'direito',
      );
    });
    it('sem o membro daquele lado, diz o que falta', () => {
      const sheet = buy(base(), 'cyberbraco', 'direito');
      const check = at(sheet, 'medscanner', 'esquerdo');
      expect(check.blocked).toMatch(/não tem um no braço esquerdo/);
      expect(check.needs?.key).toBe('cyberbraco');
      expect(at(sheet, 'cobertura-de-plastico', 'cyberperna:direito').blocked).toMatch(
        /na perna direita/,
      );
      const covered = buy(sheet, 'cobertura-de-plastico', 'cyberbraco:direito');
      expect(pieceSideLabel(covered, covered.cyberware.at(-1)!)).toBe('braço direito');
      expect(at(covered, 'cobertura-de-plastico', 'cyberbraco:direito').duplicate).toMatch(
        /no braço direito/,
      );
    });
    it('no braço de carne cabe uma garra por lado; no cyberbraço ela gasta espaço', () => {
      const claws = buy(base(), 'wolvers', 'direito');
      expect(claws.cyberware[0]).toMatchObject({ host: '', side: 'direito' });
      expect(at(claws, 'wolvers', 'direito').blocked).toMatch(/no braço direito/);
      expect(at(claws, 'estripadores', 'direito').blocked).toMatch(/já tem Wolvers/);
      expect(at(claws, 'wolvers', 'esquerdo').blocked).toBeNull();
      // A perna é outro membro.
      expect(at(claws, 'lamina-embutida', 'direito').blocked).toBeNull();
      const metal = buy(arms(), 'wolvers', 'direito');
      expect(metal.cyberware.at(-1)!.host).not.toBe('');
      expect(at(metal, 'estripadores', 'direito').blocked).toBeNull();
    });
    it('os dois lados saem do par, e par repetido não passa', () => {
      const pair = buy(arms(), 'medscanner', 'par');
      expect(pair.cyberware.slice(-2).map((item) => item.side)).toEqual(['direito', 'esquerdo']);
      expect(new Set(pair.cyberware.slice(-2).map((item) => item.host)).size).toBe(2);
      const eyes = buy(buy(base(), 'cyberolho', 'par'), 'antiofuscante');
      expect(eyes.cyberware.slice(-2).map((item) => item.side)).toEqual(['direito', 'esquerdo']);
      expect(at(eyes, 'antiofuscante').blocked).toMatch(/nos dois lados/);
    });
    it('peça antiga sem lado: herda do membro ou pede para anotar', () => {
      const old = buy(arms(), 'medscanner', 'direito');
      const bare = {
        ...old,
        cyberware: old.cyberware.map((item) =>
          item.key === 'medscanner' ? { ...item, side: '' as const } : item,
        ),
      };
      expect(pieceSideLabel(bare, bare.cyberware.at(-1)!)).toBe('braço direito');
      const claws = buy(base(), 'wolvers', 'direito');
      const loose = { ...claws, cyberware: [{ ...claws.cyberware[0]!, side: '' as const }] };
      expect(isSideMissing(loose, loose.cyberware[0]!)).toBe(true);
      expect(at(loose, 'wolvers', 'esquerdo').lines.join(' ')).toMatch(/Anote o lado/);
      const noted = setCyberwareSide(loose, loose.cyberware[0]!.id, 'esquerdo');
      expect(isSideMissing(noted, noted.cyberware[0]!)).toBe(false);
      expect(removeCyberware(noted, noted.cyberware[0]!.id).cyberware).toEqual([]);
    });
  });

  describe('apelidos do mercado', () => {
    const named = (name: string, groupLabel = '') => ({ name, groupLabel, text: '', facts: '' });
    it('leva do apelido ao item, também no plural e enquanto digita', () => {
      const sandevistan = named('Sandevistan', 'Cyberware: Neuralware');
      for (const query of ['acelerador', 'Aceleradores', 'aceler', 'reflexos', 'speedware'])
        expect(catalogMatches(sandevistan, query)).toBe(true);
      expect(catalogMatches(named('Kerenzikov'), 'acelerador')).toBe(true);
      expect(catalogMatches(named('Wolvers'), 'garras')).toBe(true);
      expect(catalogMatches(named('Espingarda', 'Armas'), 'escopeta')).toBe(true);
      expect(catalogMatches(named('Luz Baixa/Infravermelho/UV'), 'visão noturna')).toBe(true);
      expect(catalogMatches(named('Espingarda', 'Armas'), 'acelerador')).toBe(false);
    });
    it('os apelidos estão escritos como a busca lê (minúsculo, sem acento, singular)', () => {
      for (const group of Object.values(CP_MARKET_ALIASES))
        for (const [alias, targets] of Object.entries(group)) {
          for (const text of [alias, ...targets]) expect(text).toMatch(/^[a-z0-9' -]+$/);
          expect(targets.length).toBeGreaterThan(0);
        }
    });
  });
});
