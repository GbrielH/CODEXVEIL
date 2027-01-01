import { describe, expect, it } from 'vitest';
import { buildCpBook } from './books/pack';
import { CP_WEAPON_ART_KEYS, bookWeapon, weaponArtKey, weaponArtSvg } from './weapon-art';
import { CP_WEAPON_PHOTOS, weaponPhoto } from './weapon-photos';

const keys = [
  'arma-branca-leve',
  'arma-branca-media',
  'arma-branca-pesada',
  'arma-branca-muito-pesada',
  'pistola-media',
  'pistola-pesada',
  'pistola-muito-pesada',
  'smg',
  'smg-pesada',
  'espingarda',
  'rifle-de-assalto',
  'rifle-sniper',
  'arco-bestas',
  'lancador-de-granadas',
  'lanca-misseis',
  'pistola-de-ar',
  'battleglove',
  'constitution-arms-hurricane-assault-weapon',
  'pistola-de-dardos',
  'lanca-chamas',
  'kendachi-mono-three',
  'malorian-arms-3516',
  'micro-ondas',
  'lancador-de-granadas-militech-cowboy-u-56',
  'rhinemetall-emg-86-railgun',
  'shrieker',
  'bastao-de-choque',
  'arma-de-choque',
  'tsunami-arms-helix',
].map((name) => `weapon-${name}`);

describe('desenhos das armas', () => {
  it('tem uma silhueta própria para cada uma das 29 chaves do catálogo', () => {
    expect([...CP_WEAPON_ART_KEYS].sort()).toEqual([...keys].sort());
    const images = keys.map((key) => weaponArtSvg(weaponArtKey({ key, name: '' })));
    expect(new Set(images).size).toBe(29);
    for (const image of images) {
      expect(image).toContain('<svg');
      expect(image).toContain('viewBox="0 0 264 144"');
      expect(image).toContain('<path');
      expect(image.endsWith('</svg>')).toBe(true);
      expect(image).not.toMatch(/<image|<script|href=|\.webp|NaN|undefined|Infinity/i);
    }
  });

  it('também desenha as quatro armas com captura oficial', () => {
    expect(Object.keys(CP_WEAPON_PHOTOS)).toHaveLength(4);
    for (const key of Object.keys(CP_WEAPON_PHOTOS)) {
      expect(keys).toContain(key);
      expect(weaponPhoto(key)?.src).toMatch(/^\/cyberpunk\/armas\//);
      expect(weaponArtSvg(weaponArtKey({ key, name: '' }))).not.toContain('/cyberpunk/');
    }
  });

  it('usa nome, alcance, perícia e modo para armas fora da lista', () => {
    expect(weaponArtKey({ key: '', name: 'Espingarda antiga' })).toBe('shotgun');
    expect(weaponArtKey({ key: 'x', name: 'Arma', range: 'sniper' })).toBe('sniper');
    expect(weaponArtKey({ key: 'x', name: 'Arma', skill: 'archery' })).toBe('bow');
    expect(weaponArtKey({ key: 'x', name: 'Arma', mode: 'melee' })).toBe('knife');
    expect(weaponArtKey({ key: 'constructor', name: 'Arma' })).toBe('pistol');
    expect(weaponPhoto('__proto__')).toBeUndefined();
  });

  it('não coloca nomes ou chaves importados no XML', () => {
    const attack = '"><script>alert(1)</script>';
    const image = weaponArtSvg(weaponArtKey({ key: attack, name: attack }));
    expect(image).not.toContain(attack);
    expect(image).not.toContain('<script');
  });

  it('reconhece a manopla sem dados de ataque e ignora os outros grupos', () => {
    const book = buildCpBook([
      {
        kind: 'cp_gear',
        key: 'weapon-battleglove',
        name: 'Battleglove',
        data: { type: 'weapon', cost: 1000 },
      },
      {
        kind: 'cp_gear',
        key: 'gear-lanterna',
        name: 'Lanterna',
        data: { type: 'gear', cost: 20 },
      },
    ]);
    expect(bookWeapon(book, { kind: 'cp_gear', key: 'weapon-battleglove' })?.name).toBe(
      'Battleglove',
    );
    expect(bookWeapon(book, { kind: 'cp_gear', key: 'gear-lanterna' })).toBeUndefined();
    expect(bookWeapon(book, { kind: 'cp_program', key: 'weapon-battleglove' })).toBeUndefined();
    expect(bookWeapon(book, undefined)).toBeUndefined();
  });
});
