import { describe, expect, it } from 'vitest';
import { CP_VEHICLE_TERMS, vehicleShopFacts } from './help';
import type { CpVehicleLook } from './sheet';
import {
  CP_PLAIN_COLOR,
  CP_VEHICLE_ART_KEYS,
  CP_VEHICLE_PHOTOS,
  CP_VEHICLE_PHOTO_NOTICE_EN,
  cpVehicleEmblemColors,
  cpVehicleEmblemLabels,
  vehicleArtKey,
  vehicleArtSvg,
  vehicleModelPhoto,
  vehiclePaint,
  vehiclePhotoCaption,
} from './vehicle-art';
import { CP_VEHICLE_EMBLEMS } from './vehicle-plate';

const CATALOG = {
  'vehicle-motocicleta-estradeira': 'Motocicleta Estradeira',
  'vehicle-superbike': 'Superbike',
  'vehicle-compact-groundcar': 'Compact Groundcar',
  'vehicle-high-performance-groundcar': 'High Performance Groundcar',
  'vehicle-super-groundcar': 'Super Groundcar',
  'vehicle-helicoptero': 'Helicóptero',
  'vehicle-av-4-polivalente-aerodyne': 'AV-4 Polivalente Aerodyne',
  'vehicle-aerozep': 'Aerozep',
  'vehicle-jetski': 'Jetski',
  'vehicle-lancha': 'Lancha',
  'vehicle-lancha-com-cabine': 'Lancha com Cabine',
  'vehicle-iate': 'Iate',
  'vehicle-gyrocoptero': 'Gyrocóptero',
  'vehicle-av-9-super-aerodyne': 'AV-9 Super Aerodyne',
};
const look = (change: Partial<CpVehicleLook> = {}): CpVehicleLook => ({
  color: '',
  emblem: '',
  plain: false,
  ...change,
});
const ids = (svg: string) => [...svg.matchAll(/ id="([^"]*)"/g)].map((match) => match[1]!);

/** Confere se todo elemento fecha na ordem certa (o `react-native-svg` não perdoa). */
function expectWellFormed(svg: string) {
  const open: string[] = [];
  const leftover = svg.replace(
    /<(\/?)([a-zA-Z]+)((?:\s[a-zA-Z0-9:-]+="[^"<>]*")*)(\/?)>/g,
    (_, close: string, tag: string, _attributes: string, self: string) => {
      if (close) expect(open.pop()).toBe(tag);
      else if (!self) open.push(tag);
      return '';
    },
  );
  expect(leftover).toBe('');
  expect(open).toEqual([]);
}

describe('desenho dos veículos', () => {
  it('todo veículo do catálogo tem um desenho só dele', () => {
    const keys = Object.keys(CATALOG);
    for (const key of keys) expect(vehicleArtKey({ key, name: 'outro nome' })).toBe(key);
    // Sem os ids e as cores do cenário, o que sobra é a forma do veículo.
    const shapes = CP_VEHICLE_ART_KEYS.map((key) => vehicleArtSvg(key, look({ color: '#445566' })));
    expect(new Set(shapes.map((svg) => svg.replace(/cpv-[a-z0-9-]+/g, ''))).size).toBe(
      CP_VEHICLE_ART_KEYS.length,
    );
    expect(CP_VEHICLE_ART_KEYS).toEqual(expect.arrayContaining(keys));
  });

  it('é SVG bem formado, leve e só com o que o site e o app sabem desenhar', () => {
    for (const key of CP_VEHICLE_ART_KEYS)
      for (const style of [undefined, look({ emblem: 'arasaka' }), look({ plain: true })]) {
        const svg = vehicleArtSvg(key, style);
        expectWellFormed(svg);
        expect(svg).not.toMatch(
          /<(filter|foreignObject|style|script|image|text|use|mask)\b|\sstyle=|\sclass=|\son[a-z]+=|href|@import|font/i,
        );
        expect(svg.match(/https?:/g)).toHaveLength(1); // só o xmlns
        expect(svg).not.toMatch(/NaN|undefined|Infinity/);
        expect(svg.length).toBeLessThan(24_000);
      }
  });

  it('ids de gradiente não se repetem com vários desenhos na mesma página', () => {
    const page = CP_VEHICLE_ART_KEYS.flatMap((key) => [
      vehicleArtSvg(key),
      vehicleArtSvg(key, look({ color: '#112233' })),
      vehicleArtSvg(key, look({ color: '#112233', emblem: 'ncpd' })),
      vehicleArtSvg(key, look({ color: '#112233', plain: true })),
    ]);
    const all = page.flatMap(ids);
    expect(new Set(all).size).toBe(all.length);
    for (const svg of page) {
      const known = new Set(ids(svg));
      for (const [, used] of svg.matchAll(/url\(#([^)]+)\)/g)) expect(known).toContain(used);
    }
  });

  it('cor e emblema mudam o desenho; sem cor, vale a da marca', () => {
    const key = 'vehicle-super-groundcar';
    const base = vehicleArtSvg(key);
    expect(vehicleArtSvg(key, look())).toBe(base);
    expect(vehicleArtSvg(key, look({ color: '#123456' }))).not.toBe(base);
    expect(vehiclePaint(key, look({ emblem: 'arasaka' }))).toEqual({
      ...cpVehicleEmblemColors.arasaka,
      emblem: 'arasaka',
    });
    expect(vehiclePaint(key, look({ emblem: 'arasaka', color: '#FFFFFF' })).color).toBe('#ffffff');
    const marks = CP_VEHICLE_EMBLEMS.map((emblem) =>
      vehicleArtSvg(key, look({ emblem, color: '#445566' })),
    );
    expect(new Set(marks).size).toBe(CP_VEHICLE_EMBLEMS.length);
    expect(Object.keys(cpVehicleEmblemLabels).sort()).toEqual([...CP_VEHICLE_EMBLEMS].sort());
  });

  it('descaracterizado: some a marca, fica a cor escolhida e, sem escolha, o cinza', () => {
    const key = 'seda';
    const { accent } = cpVehicleEmblemColors.arasaka;
    // 1. Cor e marca: fica só a cor.
    const painted = vehiclePaint(key, look({ plain: true, color: '#1f56b0', emblem: 'arasaka' }));
    expect(painted).toMatchObject({ color: '#1f56b0', emblem: '' });
    // 2. Só a marca: cinza, e não a cor dela.
    expect(vehiclePaint(key, look({ plain: true, emblem: 'arasaka' }))).toMatchObject({
      color: CP_PLAIN_COLOR,
      emblem: '',
    });
    // 3. Nada escolhido: cinza também.
    expect(vehiclePaint(key, look({ plain: true })).color).toBe(CP_PLAIN_COLOR);
    const svg = vehicleArtSvg(key, look({ plain: true, color: '#1f56b0', emblem: 'arasaka' }));
    expect(svg).not.toContain(accent);
    expect(svg).toBe(vehicleArtSvg(key, look({ plain: true, color: '#1f56b0' })));
  });

  it('cor, emblema ou chave inválidos não entram no SVG', () => {
    const attack = '"/><script>alert(1)</script>';
    const bad = { color: attack, emblem: attack, plain: false } as unknown as CpVehicleLook;
    expect(vehicleArtSvg('seda', bad)).toBe(vehicleArtSvg('seda'));
    expect(vehicleArtSvg(attack)).toBe(vehicleArtSvg('seda'));
    for (const color of ['#fff', 'red', '#12345g', '#1234567', 'url(#x)'])
      expect(vehicleArtSvg('seda', look({ color }))).toBe(vehicleArtSvg('seda'));
    for (const key of ['constructor', '__proto__', ''])
      expect(vehicleArtSvg(key)).toBe(vehicleArtSvg('seda'));
  });

  it('veículo da história, sem chave: o nome escolhe a silhueta', () => {
    const cases: Record<string, string> = {
      'Archer Hella EC-D I360': 'seda',
      'Villefort Alvarado V4F 570 Delegate': 'seda',
      'Villefort Cortes V5000 Valor': 'seda',
      'Militech Hellhound': 'blindado',
      'Chevillon Emperor 620 Ragnar': 'blindado',
      'Carro do Venn — Chevillon Emperor 620 Ragnar (sedã blindado autônomo, sem logo)': 'blindado',
      'Mizutani Shion MZ2': 'esportivo',
      'Quadra Type-66 Avenger': 'esportivo',
      'Quadra Turbo-R V-Tech': 'esportivo',
      'Thorton Mackinaw MTL1': 'picape',
      'Thorton Colby CX410 Butte': 'picape',
      'Thorton Colby C125': 'picape',
      'Mahir Supron FS3': 'van',
      'Yaiba Kusanagi CT-3X': 'moto',
      'Yaiba Kusanagi Akashi': 'moto',
      'Furgão velho': 'van',
      'Lancha do Tio': 'vehicle-lancha',
      'Qualquer coisa': 'seda',
      '': 'seda',
    };
    for (const [name, art] of Object.entries(cases))
      expect(vehicleArtKey({ key: '', name }), name).toBe(art);
    for (const [key, name] of Object.entries(CATALOG))
      expect(vehicleArtKey({ key: '', name }), name).toBe(key);
  });
});

describe('captura oficial do modelo', () => {
  it('só existe para veículo do catálogo, de fonte oficial e com legenda', () => {
    for (const [key, photo] of Object.entries(CP_VEHICLE_PHOTOS)) {
      expect(CATALOG).toHaveProperty(key);
      expect(photo.source).toMatch(
        /^https:\/\/((shared|clan)\.akamai\.steamstatic\.com|cdn-l-cyberpunk\.cdprojektred\.com)\//,
      );
      expect(vehiclePhotoCaption(photo)).toContain(photo.model);
    }
    expect(CP_VEHICLE_PHOTO_NOTICE_EN).toContain('unofficial fan work');
  });

  it('sai de cena quando o dono muda a cor, a marca ou descaracteriza', () => {
    const key = 'vehicle-superbike';
    expect(vehicleModelPhoto({ key })?.model).toBe('Yaiba Kusanagi CT-3X');
    expect(vehicleModelPhoto({ key, look: look() })).toBeDefined();
    for (const change of [{ color: '#112233' }, { emblem: 'arasaka' as const }, { plain: true }])
      expect(vehicleModelPhoto({ key, look: look(change) })).toBeUndefined();
    for (const other of ['', 'vehicle-iate', 'constructor'])
      expect(vehicleModelPhoto({ key: other })).toBeUndefined();
  });

  it('a legenda avisa quando o modelo é só parecido', () => {
    expect(vehiclePhotoCaption(CP_VEHICLE_PHOTOS['vehicle-high-performance-groundcar']!)).toBe(
      'Na imagem: Quadra Turbo-R V-Tech, de Cyberpunk 2077 (parecido: o do livro leva 4 pessoas).',
    );
    expect(vehiclePhotoCaption(CP_VEHICLE_PHOTOS['vehicle-superbike']!)).not.toContain('parecido');
  });
});

describe('números do veículo na loja', () => {
  it('escreve por extenso o que o livro abrevia', () => {
    expect(
      vehicleShopFacts({
        sdp: 35,
        text: 'Motocicleta alimentada por CHOOH² comum. Assentos: 2. Combate: 20 MOVE. Narrativa: 100 MPH/ 161 KPH. Custo: 20,000eb (Super Luxuoso).',
      }),
    ).toEqual([
      'SDP 35 (aguenta 35 de dano)',
      '2 lugares',
      '20 MOVE em combate (até 40 m por turno)',
      'até 161 km/h na história',
    ]);
    expect(
      vehicleShopFacts({
        sdp: 100,
        text: 'Iates têm quartos personalizados. Assentos: 4 por Cabine. Combate: 10 MOVE. Narrativa: 15 MPH/ 24 KPH. Custo: 50,000eb (Super Luxuoso) por quarto abaixo ou acima do convés (mínimo quatro quartos).',
      }),
    ).toEqual([
      'SDP 100 (aguenta 100 de dano)',
      '4 lugares por cabine',
      '10 MOVE em combate (até 20 m por turno)',
      'até 24 km/h na história',
      'preço por quarto, mínimo de 4',
    ]);
    expect(vehicleShopFacts({ text: '' })).toEqual([]);
  });

  it('todo termo do card tem explicação', () => {
    const help = CP_VEHICLE_TERMS.join('\n');
    for (const term of ['SDP', 'SP:', 'Lugares', 'MOVE', 'história', 'CHOOH²', 'quarto', 'eb'])
      expect(help).toContain(term);
    expect(help).not.toMatch(/veja no livro/i);
  });
});
