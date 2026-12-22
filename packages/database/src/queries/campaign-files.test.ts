import { describe, expect, it } from 'vitest';
import {
  MAX_CAMPAIGN_FILE_BYTES,
  campaignFileName,
  campaignFilePath,
  campaignFileProblem,
  isCampaignFilePath,
} from './campaign-files';

const CAMPAIGN = '11111111-2222-4333-8444-555555555555';
const FILE = '66666666-2222-4333-8444-555555555555';
const bytes = (text: string) => new TextEncoder().encode(text);

describe('PDF do quadro', () => {
  it('o caminho é só da campanha certa e só no formato do banco', () => {
    const path = campaignFilePath(CAMPAIGN, FILE);
    expect(isCampaignFilePath(path)).toBe(true);
    expect(isCampaignFilePath(path, CAMPAIGN)).toBe(true);
    expect(isCampaignFilePath(path, FILE)).toBe(false);
    for (const bad of [null, 7, `${path}.exe`, path.replace('/files/', '/boards/'), `x/${path}`])
      expect(isCampaignFilePath(bad)).toBe(false);
  });

  it('o nome fica em uma linha, sem pasta e sem .pdf', () => {
    expect(campaignFileName('C:\\mesa\\Dossiê  da\nmaleta.PDF')).toBe('Dossiê da maleta');
    expect(campaignFileName('.pdf')).toBe('Documento');
    expect(campaignFileName('a'.repeat(300))).toHaveLength(120);
  });

  it('confere pelo conteúdo e pelo tamanho, com o motivo em português', () => {
    expect(campaignFileProblem(500, bytes('%PDF-1.7 …'))).toBeNull();
    expect(campaignFileProblem(500, bytes('PK zip'))).toBe('Este arquivo não é um PDF válido.');
    expect(campaignFileProblem(0, bytes(''))).toBe('O arquivo está vazio.');
    expect(campaignFileProblem(MAX_CAMPAIGN_FILE_BYTES + 1, bytes('%PDF-'))).toContain('20 MB');
  });
});
