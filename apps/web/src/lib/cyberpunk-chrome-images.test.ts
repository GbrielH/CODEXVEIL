import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CP_CHROME_IMAGE_KEYS } from '@codexveil/rpg-systems/cyberpunk-red';
import { describe, expect, it } from 'vitest';

describe('imagens do cromo no site', () => {
  it('cada item com imagem tem o arquivo, e não sobra arquivo sem item', () => {
    const files = readdirSync(join(process.cwd(), 'public/cyberpunk/cromos'))
      .filter((file) => file.endsWith('.webp'))
      .map((file) => file.replace(/\.webp$/, ''))
      .sort();
    expect(files).toEqual([...CP_CHROME_IMAGE_KEYS].sort());
  });
});
